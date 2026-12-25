#pragma once

// OpenQuatt link glue for chill-controller.yaml.
//
// This controller is the "controller side" of the OpenQuatt chill-link protocol
// (oq_chill_link_logic.h, copied unchanged from OpenQuatt; both projects are
// GPL-3.0). OpenQuatt discovers it on the LAN, pairs with it using the pairing
// code shown on this controller's web page, sends it a mode + setpoint and gets
// its status back. Everything Chill-specific (the Modbus registers) stays in the
// YAML; this header only holds link state and small pure helpers.

#include <math.h>
#include <stdio.h>
#include <string.h>

#include <cmath>
#include <string>

#include "esphome/core/hal.h"
#include "esphome/core/helpers.h"
#include "esphome/core/log.h"
#include "esphome/core/preferences.h"
#include "esphome/components/sensor/sensor.h"
#include "oq_chill_link_logic.h"

// No fresh Modbus data for this long = the board is unreachable: report a fault.
static constexpr uint32_t kChillModbusStaleMs = 30000;
// Re-assert a command that the board has not reflected after this long.
static constexpr uint32_t kChillReapplyMs = 10000;

struct ChillLinkState {
  bool ready = false;
  oq_chill_link::Controller controller;
  char code[oq_chill_link::kPairingCodeTextLen + 1] = {};
  char id[2 * oq_chill_link::kIdLen + 1] = {};
  uint32_t last_modbus_ms = 0;
  bool modbus_seen = false;
  bool was_linked = false;
  bool command_known = false;
  oq_chill_link::Mode last_mode = oq_chill_link::Mode::OFF;
  float last_setpoint = NAN;
  oq_chill_link::FanMode last_fan = oq_chill_link::FanMode::DEFAULT;
  uint32_t last_apply_ms = 0;
};

inline ChillLinkState& chill_link() {
  static ChillLinkState state;
  return state;
}

// Brings the link up once (after Wi-Fi, so the hardware RNG is seeded). The
// pairing code is generated once per device and kept in flash; a non-empty
// `configured_code` overrides it.
inline bool chill_link_begin(const char* configured_code) {
  ChillLinkState& s = chill_link();
  if (s.ready) return true;
  if (configured_code != nullptr && configured_code[0] != '\0') {
    strncpy(s.code, configured_code, sizeof(s.code) - 1);
  } else {
    struct Stored {
      uint32_t magic;
      uint8_t random[10];
    };
    static constexpr uint32_t kMagic = 0x4f43504b;  // "OCPK"
    auto pref = esphome::global_preferences->make_preference<Stored>(esphome::fnv1_hash("openchill_pairing"), true);
    Stored stored{};
    if (!pref.load(&stored) || stored.magic != kMagic) {
      stored.magic = kMagic;
      for (uint8_t& byte : stored.random) byte = static_cast<uint8_t>(esphome::random_uint32());
      pref.save(&stored);
      esphome::global_preferences->sync();
    }
    oq_chill_link::format_pairing_code(stored.random, s.code);
  }
  oq_chill_link::Key key;
  if (!oq_chill_link::derive_key(s.code, key)) return false;
  oq_chill_link::PeerId self;
  esphome::get_mac_address_raw(self.bytes);
  uint32_t nonce = esphome::random_uint32();
  oq_chill_link::controller_init(s.controller, self, nonce == 0 ? 1 : nonce, key);
  oq_chill_link::format_id(self, s.id);
  s.ready = true;
  return true;
}

inline bool chill_link_linked() {
  const ChillLinkState& s = chill_link();
  return s.ready && oq_chill_link::controller_linked(s.controller, esphome::millis());
}

// Call whenever a Modbus read from the board succeeds.
inline void chill_link_note_modbus() {
  ChillLinkState& s = chill_link();
  s.last_modbus_ms = esphome::millis();
  s.modbus_seen = true;
}

inline bool chill_link_modbus_fresh(uint32_t now_ms) {
  const ChillLinkState& s = chill_link();
  return s.modbus_seen && static_cast<uint32_t>(now_ms - s.last_modbus_ms) <= kChillModbusStaleMs;
}

// Condensate tank from the board's level switches; unknown without fresh data.
inline oq_chill_link::WaterTank chill_link_tank(bool fresh, bool present, bool half_full, bool full) {
  if (!fresh) return oq_chill_link::WaterTank::UNKNOWN;
  if (!present) return oq_chill_link::WaterTank::MISSING;
  if (full) return oq_chill_link::WaterTank::FULL;
  if (half_full) return oq_chill_link::WaterTank::HALF;
  return oq_chill_link::WaterTank::OK;
}

inline const char* chill_link_tank_text(oq_chill_link::WaterTank tank) {
  switch (tank) {
    case oq_chill_link::WaterTank::OK:
      return "in orde";
    case oq_chill_link::WaterTank::HALF:
      return "halfvol";
    case oq_chill_link::WaterTank::FULL:
      return "vol";
    case oq_chill_link::WaterTank::MISSING:
      return "ontbreekt";
    default:
      return "onbekend";
  }
}

// Board mode register value for a link mode (0 standby, 1 cool, 2 heat).
inline float chill_link_board_mode(oq_chill_link::Mode mode) {
  return mode == oq_chill_link::Mode::COOL ? 1.0f : mode == oq_chill_link::Mode::HEAT ? 2.0f : 0.0f;
}

// Board pump-speed code, as measured on our own unit: code 0 runs the pump at full speed
// (~6000 rpm), 470 at ~4900 rpm, 803 at ~3770 rpm, and 975 switches it off. OpenChill's
// percentage runs linearly between those points: 100 % = 0, 50 % = 470, 5 % = 803. The
// board only runs its pump while the unit is active, so this only sets how fast. Clamped
// to at least kChillPumpMinPercent, so the setting can never select the off code.
static constexpr float kChillPumpMinPercent = 5.0f;
inline float chill_link_pump_code(float percent) {
  if (!std::isfinite(percent) || percent >= 100.0f) return 0.0f;
  const float p = percent < kChillPumpMinPercent ? kChillPumpMinPercent : percent;
  if (p >= 50.0f) return roundf(470.0f * (100.0f - p) / 50.0f);
  return roundf(470.0f + (803.0f - 470.0f) * (50.0f - p) / 45.0f);
}

// Fan preset the board should get. A unit that is switched on but has its compressor off
// (start-up wait, minimum off time, target reached) keeps its fan at the preset and blows
// unheated air; with pause_low it drops to low until the compressor runs again.
inline const char* chill_link_fan_target(const char* preset, bool switched_on, bool compressor_on,
                                         bool pause_low) {
  if (pause_low && switched_on && !compressor_on) return "laag";
  return preset;
}

// Fan preset <-> the board's fan-mode register (0 normal, 1 low, 2 high) and the option
// names of the local "Ventilatorstand" select.
inline const char* chill_link_fan_option(oq_chill_link::FanMode fan) {
  switch (fan) {
    case oq_chill_link::FanMode::LOW:
      return "laag";
    case oq_chill_link::FanMode::HIGH:
      return "hoog";
    case oq_chill_link::FanMode::NORMAL:
      return "normaal";
    default:
      return nullptr;  // DEFAULT: keep the local setting
  }
}

inline oq_chill_link::FanMode chill_link_fan_from_board(float code) {
  if (code == 0.0f) return oq_chill_link::FanMode::NORMAL;
  if (code == 1.0f) return oq_chill_link::FanMode::LOW;
  if (code == 2.0f) return oq_chill_link::FanMode::HIGH;
  return oq_chill_link::FanMode::DEFAULT;  // unknown
}

// A temperature from the board, or NAN when the board is stale or reports its sensor-fault value.
inline float chill_link_temp(bool fresh, esphome::sensor::Sensor* sensor) {
  if (!fresh || sensor == nullptr || !sensor->has_state() || !std::isfinite(sensor->state)) return NAN;
  return sensor->state <= -98.0f ? NAN : sensor->state;  // no real reading (missing or broken sensor)
}

inline int32_t chill_link_count(bool fresh, esphome::sensor::Sensor* sensor) {
  if (!fresh || sensor == nullptr || !sensor->has_state() || !std::isfinite(sensor->state) || sensor->state < 0) return -1;
  return static_cast<int32_t>(lroundf(sensor->state));
}

// --- Frost guard on the water side ------------------------------------------------------
// In heating the water-side heat exchanger evaporates. When its liquid-side temperature (T7)
// drops too low, the board stops the compressor with a frost protection (protections bit 11,
// seen on our unit). Bit 12 is treated as a latched protection (not seen yet). The controller's
// own, conservative rule: after a trip the unit stays off until the compressor has rested
// for its minimum off time and T7 is warm again, and after two trips it stays off until 30
// minutes after the first one (or until someone resets the guard). It does not wait for the
// board to drop the trip bit: on 2026-12-07 the board kept it for 25+ minutes with the unit
// off and T7 at 24 degC, so the unit never came back. The board's own protection still
// decides when the compressor may start again. Because the bit can stay up, a trip is also
// counted when the board stops a run that began with the bit already up while the water side
// is cold and the unit was still switched on (a stop the controller or OpenQuatt asked for is
// no trip): a held bit cannot rise again to signal it.
static constexpr uint16_t kProtAntifreezeTrip = 0x0800;    // bit 11
static constexpr uint16_t kProtAntifreezeLatched = 0x1000;  // bit 12
static constexpr uint32_t kGuardWindowMs = 30UL * 60UL * 1000UL;
static constexpr uint32_t kGuardCompressorOffMs = 180000;
static constexpr float kGuardT7ResumeC = 7.0f;

enum class ChillGuardReason : uint8_t { NONE = 0, AFTER_TRIP, TWO_TRIPS, LATCHED };

struct ChillGuard {
  bool tripping = false;     // bit 11 seen at the previous update
  uint8_t trips = 0;         // trips within the window (0..2)
  uint32_t first_trip_ms = 0;
  bool recovered = true;     // the last trip has cleared (compressor rested, T7 warm)
  bool compressor_seen = false;
  uint32_t compressor_on_ms = 0;  // last time the compressor ran
  bool compressor_was_on = false;     // the compressor at the previous update
  bool run_began_tripping = false;    // this run began with the bit up, and it has stayed up
};

inline ChillGuard& chill_guard() {
  static ChillGuard guard;
  return guard;
}

// Forgets the trips, not what it saw: a trip bit the board still holds is not counted again.
inline void chill_guard_clear() {
  ChillGuard& g = chill_guard();
  g.trips = 0;
  g.first_trip_ms = 0;
  g.recovered = true;
}

// Call every tick with fresh board data; stale data leaves the state as it is. switched_on: the
// unit's on/off setting as the controller last wrote it.
inline ChillGuardReason chill_guard_update(uint32_t now_ms, bool fresh, uint16_t protections, bool compressor_on,
                                           float t7_c, bool switched_on = true) {
  ChillGuard& g = chill_guard();
  if (fresh) {
    if (g.trips > 0 && static_cast<uint32_t>(now_ms - g.first_trip_ms) >= kGuardWindowMs) {
      g.trips = 0;  // the window has passed
    }
    const bool trip = (protections & kProtAntifreezeTrip) != 0;
    if (compressor_on && !g.compressor_was_on) g.run_began_tripping = trip;
    if (!trip) g.run_began_tripping = false;  // a later rise is an edge again
    const bool cold = !std::isfinite(t7_c) || t7_c < kGuardT7ResumeC;
    const bool held_trip = g.compressor_was_on && !compressor_on && g.run_began_tripping && cold && switched_on;
    if ((trip && !g.tripping) || held_trip) {
      g.run_began_tripping = false;  // one trip, one count (also when an edge comes first)
      if (g.trips == 0) g.first_trip_ms = now_ms;
      if (g.trips < 2) g.trips++;
      g.recovered = false;
      ESP_LOGW("chill-guard", "Antifreeze protection tripped (%u in 30 min): Chill held off", g.trips);
    }
    g.tripping = trip;
    g.compressor_was_on = compressor_on;
    if (compressor_on) {
      g.compressor_seen = true;
      g.compressor_on_ms = now_ms;
    }
    const bool rested = !compressor_on &&
                        (!g.compressor_seen || static_cast<uint32_t>(now_ms - g.compressor_on_ms) >= kGuardCompressorOffMs);
    if (!g.recovered && rested && (!std::isfinite(t7_c) || t7_c >= kGuardT7ResumeC)) g.recovered = true;
    if ((protections & kProtAntifreezeLatched) != 0) return ChillGuardReason::LATCHED;
  }
  if (g.trips >= 2 && static_cast<uint32_t>(now_ms - g.first_trip_ms) < kGuardWindowMs) return ChillGuardReason::TWO_TRIPS;
  if (!g.recovered) return ChillGuardReason::AFTER_TRIP;
  return ChillGuardReason::NONE;
}

// The guard's current verdict without new board data, plus the board's own latched lockout.
inline ChillGuardReason chill_guard_state(uint32_t now_ms, uint16_t protections) {
  if ((protections & kProtAntifreezeLatched) != 0) return ChillGuardReason::LATCHED;
  return chill_guard_update(now_ms, false, 0, false, NAN);
}

// Whole minutes (rounded up) until the two-trip pause ends; -1 when there is none.
inline int32_t chill_guard_release_minutes(uint32_t now_ms) {
  const ChillGuard& g = chill_guard();
  const uint32_t elapsed = static_cast<uint32_t>(now_ms - g.first_trip_ms);
  if (g.trips < 2 || elapsed >= kGuardWindowMs) return -1;
  return static_cast<int32_t>((kGuardWindowMs - elapsed + 59999UL) / 60000UL);
}

inline const char* chill_guard_text(ChillGuardReason reason) {
  switch (reason) {
    case ChillGuardReason::AFTER_TRIP:
      return "wacht na vorstbeveiliging";
    case ChillGuardReason::TWO_TRIPS:
      return "2x vorstbeveiliging: pauze tot 30 min na de eerste";
    case ChillGuardReason::LATCHED:
      return "vergrendelde beveiliging van het board (bit 12)";
    default:
      return "geen";
  }
}

// --- Attention for OpenQuatt: why the unit is held off or waits ----------------------------
// OpenQuatt shows it with what the owner can do; it decides on the fault flag only.
struct ChillAttention {
  oq_chill_link::Attention reason = oq_chill_link::Attention::NONE;
  uint32_t since_ms = 0;
};

inline ChillAttention& chill_attention() {
  static ChillAttention attention;
  return attention;
}

// Call every status tick. protection_held: the unit was switched on but its board holds a
// temporary protection (operating status 7) and does not start.
inline oq_chill_link::Attention chill_attention_update(uint32_t now_ms, bool fresh, ChillGuardReason guard,
                                                       bool board_fault, bool protection_held) {
  using oq_chill_link::Attention;
  Attention reason = Attention::NONE;
  if (!fresh) {
    reason = Attention::UNIT_SILENT;
  } else if (guard == ChillGuardReason::LATCHED) {
    reason = Attention::UNIT_LOCKED;
  } else if (board_fault) {
    reason = Attention::UNIT_FAULT;
  } else if (guard == ChillGuardReason::TWO_TRIPS) {
    reason = Attention::FROST_PAUSE;
  } else if (guard == ChillGuardReason::AFTER_TRIP) {
    reason = Attention::FROST_WAIT;
  } else if (protection_held) {
    reason = Attention::UNIT_PROTECTION;
  }
  ChillAttention& a = chill_attention();
  if (reason != a.reason) {
    a.reason = reason;
    a.since_ms = now_ms;
  }
  return reason;
}

// Whole minutes the current attention has lasted; -1 when there is nothing to report.
inline int32_t chill_attention_minutes(uint32_t now_ms) {
  const ChillAttention& a = chill_attention();
  if (a.reason == oq_chill_link::Attention::NONE) return -1;
  return static_cast<int32_t>(static_cast<uint32_t>(now_ms - a.since_ms) / 60000UL);
}

// --- Diagnostics: why the compressor last stopped, and lost OpenQuatt links -------------
struct ChillDiag {
  uint32_t link_losses = 0;
  uint32_t last_link_loss_ms = 0;
  bool compressor_was_on = false;
  char last_stop[128] = "nog geen stop gezien";
};

inline ChillDiag& chill_diag() {
  static ChillDiag diag;
  return diag;
}

inline void chill_diag_link_lost(uint32_t now_ms) {
  ChillDiag& d = chill_diag();
  d.link_losses++;
  d.last_link_loss_ms = now_ms == 0 ? 1 : now_ms;
}

// Call every tick with fresh board data. `when` is a short time text (clock time or uptime).
inline void chill_diag_update(uint32_t now_ms, bool fresh, bool compressor_on, const char* when, bool guarded,
                              uint16_t protections, uint16_t protections2, int operating_status, bool commanded_off,
                              bool is_working) {
  ChillDiag& d = chill_diag();
  if (!fresh) return;
  if (d.compressor_was_on && !compressor_on) {
    const bool recent_link_loss =
        d.last_link_loss_ms != 0 && static_cast<uint32_t>(now_ms - d.last_link_loss_ms) < 60000;
    const char* why = guarded                 ? "bewaking (vorstbeveiliging)"
                      : protections != 0      ? "beveiliging van het board"
                      : protections2 != 0     ? "beveiliging van het board (2)"
                      : recent_link_loss      ? "verbinding met OpenQuatt weg"
                      : commanded_off         ? "OpenQuatt stuurde uit"
                      : !is_working           ? "aan/uit stond op 0"
                                              : "eigen regeling van het board";
    snprintf(d.last_stop, sizeof(d.last_stop), "%s: %s (status %d, beveiliging 0x%04X/0x%04X)", when, why,
             operating_status, protections, protections2);
    ESP_LOGW("chill-diag", "Compressor stopped: %s", d.last_stop);
  }
  d.compressor_was_on = compressor_on;
}

// ---------------- Doorstroomtest (water-side flow test) ----------------
// Asked for by OpenQuatt (commissioning wizard) or the local button. The unit is first
// switched off (on/off register 0) until its compressor has stopped; then the board goes to its
// manual mode with every relay off except the water-side valve, and the Chill's own pump
// circulates for kFlowTestRunMs. The controller judges the result itself: the flow switch
// must have been closed for the last kFlowTestFlowHoldMs with the pump turning. Leaving
// the test (finished, cancelled, fault, stale board) puts the board back in its normal
// mode; the YAML also re-asserts normal mode whenever no test runs (after a reboot too).
static constexpr uint32_t kFlowTestRunMs = 60000;
static constexpr uint32_t kFlowTestFlowHoldMs = 20000;
static constexpr uint32_t kFlowTestStopTimeoutMs = 240000;
static constexpr int32_t kFlowTestMinPumpRpm = 1000;
static constexpr float kFlowTestPumpPercent = 50.0f;
// Board manual mode and relay mask (water-side valve only; never the compressor bit).
static constexpr float kBoardOperatingNormal = 0.0f;
static constexpr float kBoardOperatingManual = 3.0f;
static constexpr float kBoardRelaysOff = 0.0f;
static constexpr float kBoardRelayValveOnly = 4.0f;
static constexpr float kBoardPumpOffCode = 975.0f;  // pump-speed code for 0 % (off)

enum class ChillFlowPhase : uint8_t { IDLE, STOPPING, RUNNING };

struct ChillFlowTest {
  ChillFlowPhase phase = ChillFlowPhase::IDLE;
  oq_chill_link::FlowTest result = oq_chill_link::FlowTest::IDLE;
  uint32_t since_ms = 0;       // start of the current phase
  bool flow_seen = false;      // flow switch closed since flow_since_ms
  uint32_t flow_since_ms = 0;
  int32_t last_pump_rpm = -1;  // pump speed when the result was judged
  bool local_request = false;  // the local button asked for one run
  bool done = false;           // a run ended; the request must drop before the next one
};

inline ChillFlowTest& chill_flow_test() {
  static ChillFlowTest state;
  return state;
}

inline void chill_flow_test_finish(ChillFlowTest& f, oq_chill_link::FlowTest result, uint32_t now_ms) {
  f.phase = ChillFlowPhase::IDLE;
  f.result = result;
  f.since_ms = now_ms;
  f.flow_seen = false;
  f.local_request = false;
  f.done = true;
}

// One step every control tick. `oq_request`: OpenQuatt's command asks for the test.
// `blocked`: guard active or board fault. Returns the phase to apply.
inline ChillFlowPhase chill_flow_test_update(uint32_t now_ms, bool oq_request, bool fresh, bool blocked,
                                             bool compressor_on, bool flow_switch, int32_t pump_rpm) {
  ChillFlowTest& f = chill_flow_test();
  const bool requested = oq_request || f.local_request;
  if (!requested) f.done = false;
  if (f.phase == ChillFlowPhase::IDLE) {
    if (!requested || f.done) return f.phase;
    if (!fresh || blocked) {
      chill_flow_test_finish(f, oq_chill_link::FlowTest::ABORTED, now_ms);
      return f.phase;
    }
    f.phase = ChillFlowPhase::STOPPING;
    f.result = oq_chill_link::FlowTest::RUNNING;
    f.since_ms = now_ms;
  }
  if (!requested) {
    chill_flow_test_finish(f, oq_chill_link::FlowTest::ABORTED, now_ms);
    f.done = false;
    return f.phase;
  }
  if (!fresh || blocked) {
    chill_flow_test_finish(f, oq_chill_link::FlowTest::ABORTED, now_ms);
    return f.phase;
  }
  if (f.phase == ChillFlowPhase::STOPPING) {
    if (compressor_on) {
      if (static_cast<uint32_t>(now_ms - f.since_ms) >= kFlowTestStopTimeoutMs)
        chill_flow_test_finish(f, oq_chill_link::FlowTest::ABORTED, now_ms);
      return f.phase;
    }
    f.phase = ChillFlowPhase::RUNNING;
    f.since_ms = now_ms;
    f.flow_seen = false;
  }
  // RUNNING
  if (flow_switch) {
    if (!f.flow_seen) {
      f.flow_seen = true;
      f.flow_since_ms = now_ms;
    }
  } else {
    f.flow_seen = false;
  }
  if (static_cast<uint32_t>(now_ms - f.since_ms) >= kFlowTestRunMs) {
    f.last_pump_rpm = pump_rpm;
    const bool pump_ok = pump_rpm >= kFlowTestMinPumpRpm;
    const bool flow_ok = f.flow_seen && static_cast<uint32_t>(now_ms - f.flow_since_ms) >= kFlowTestFlowHoldMs;
    chill_flow_test_finish(f,
                           !pump_ok   ? oq_chill_link::FlowTest::NO_PUMP
                           : flow_ok ? oq_chill_link::FlowTest::PASSED
                                     : oq_chill_link::FlowTest::NO_FLOW,
                           now_ms);
  }
  return f.phase;
}

// ---------------- Ontluchten (purge) ----------------
// Asked for by OpenQuatt while its own pump circulates (commissioning wizard). After the
// compressor has stopped, the board goes to its manual mode with the compressor and the
// unit's pump off; only the water-side valve follows the request (closed, then open), so
// the circulating water pushes the air out. Ends when the request drops (commands stop
// within 30 s), on a fault, a stale board or after kPurgeMaxMs.
static constexpr uint32_t kPurgeMaxMs = 20UL * 60UL * 1000UL;

enum class ChillPurgePhase : uint8_t { IDLE, STOPPING, ACTIVE };

struct ChillPurge {
  ChillPurgePhase phase = ChillPurgePhase::IDLE;
  bool valve_open = false;
  uint32_t since_ms = 0;  // start of the current phase
  bool done = false;      // ended early or timed out; the request must drop first
};

inline ChillPurge& chill_purge() {
  static ChillPurge state;
  return state;
}

inline ChillPurgePhase chill_purge_update(uint32_t now_ms, oq_chill_link::Purge request, bool fresh, bool blocked,
                                          bool compressor_on) {
  ChillPurge& p = chill_purge();
  const bool requested = request != oq_chill_link::Purge::NONE;
  if (!requested) {
    p = ChillPurge{};
    return p.phase;
  }
  if (p.done) return p.phase;
  if (!fresh || blocked) {
    p.phase = ChillPurgePhase::IDLE;
    p.done = true;
    return p.phase;
  }
  p.valve_open = request == oq_chill_link::Purge::VALVE_OPEN;
  if (p.phase == ChillPurgePhase::IDLE) {
    p.phase = ChillPurgePhase::STOPPING;
    p.since_ms = now_ms;
  }
  if (p.phase == ChillPurgePhase::STOPPING) {
    if (compressor_on) {
      if (static_cast<uint32_t>(now_ms - p.since_ms) >= kFlowTestStopTimeoutMs) {
        p.phase = ChillPurgePhase::IDLE;
        p.done = true;
      }
      return p.phase;
    }
    p.phase = ChillPurgePhase::ACTIVE;
    p.since_ms = now_ms;
  }
  if (static_cast<uint32_t>(now_ms - p.since_ms) >= kPurgeMaxMs) {
    p.phase = ChillPurgePhase::IDLE;
    p.done = true;
  }
  return p.phase;
}

inline oq_chill_link::PurgeState chill_purge_report() {
  const ChillPurge& p = chill_purge();
  switch (p.phase) {
    case ChillPurgePhase::STOPPING:
      return oq_chill_link::PurgeState::STOPPING;
    case ChillPurgePhase::ACTIVE:
      return p.valve_open ? oq_chill_link::PurgeState::VALVE_OPEN : oq_chill_link::PurgeState::VALVE_CLOSED;
    default:
      return oq_chill_link::PurgeState::NONE;
  }
}

inline std::string chill_purge_text(uint32_t now_ms) {
  const ChillPurge& p = chill_purge();
  char text[48];
  const long seconds = static_cast<long>(static_cast<uint32_t>(now_ms - p.since_ms) / 1000);
  switch (p.phase) {
    case ChillPurgePhase::STOPPING:
      snprintf(text, sizeof(text), "bezig: compressor stopt (%ld s)", seconds);
      return text;
    case ChillPurgePhase::ACTIVE:
      snprintf(text, sizeof(text), "klep %s, pomp uit (%ld s)", p.valve_open ? "open" : "dicht", seconds);
      return text;
    default:
      return p.done ? "afgebroken" : "uit";
  }
}

// A firmware update restarts the controller, which stops the unit. Install only while it
// stands still anyway: compressor off and no flow test or purge running.
inline bool chill_update_idle(bool compressor_on) {
  return !compressor_on && chill_flow_test().phase == ChillFlowPhase::IDLE &&
         chill_purge().phase == ChillPurgePhase::IDLE;
}

// Seconds the current run has lasted (0 when idle).
inline int32_t chill_flow_test_seconds(uint32_t now_ms) {
  const ChillFlowTest& f = chill_flow_test();
  if (f.phase == ChillFlowPhase::IDLE) return 0;
  return static_cast<int32_t>(static_cast<uint32_t>(now_ms - f.since_ms) / 1000);
}

inline std::string chill_flow_test_text(uint32_t now_ms) {
  const ChillFlowTest& f = chill_flow_test();
  char text[64];
  if (f.phase == ChillFlowPhase::STOPPING) {
    snprintf(text, sizeof(text), "bezig: compressor stopt (%ld s)", static_cast<long>(chill_flow_test_seconds(now_ms)));
    return text;
  }
  if (f.phase == ChillFlowPhase::RUNNING) {
    snprintf(text, sizeof(text), "bezig: pomp draait (%ld/%lu s)", static_cast<long>(chill_flow_test_seconds(now_ms)),
             static_cast<unsigned long>(kFlowTestRunMs / 1000));
    return text;
  }
  switch (f.result) {
    case oq_chill_link::FlowTest::PASSED:
      snprintf(text, sizeof(text), "geslaagd (pomp %ld rpm)", static_cast<long>(f.last_pump_rpm));
      return text;
    case oq_chill_link::FlowTest::NO_FLOW:
      return "mislukt: geen doorstroming";
    case oq_chill_link::FlowTest::NO_PUMP:
      snprintf(text, sizeof(text), "mislukt: pomp draait niet (%ld rpm)", static_cast<long>(f.last_pump_rpm));
      return text;
    case oq_chill_link::FlowTest::ABORTED:
      return "afgebroken";
    default:
      return "nog niet gedaan";
  }
}

inline float chill_link_clamp_setpoint(float setpoint, float min_value, float max_value) {
  if (!std::isfinite(setpoint)) return min_value;
  const float rounded = roundf(setpoint);
  return rounded < min_value ? min_value : rounded > max_value ? max_value : rounded;
}

// --- Startup sound -------------------------------------------------------------------------------
// packages/buzzer.yaml marks that this controller has a buzzer. The link then reports
// kFeatureStartupSound to OpenQuatt, and leaves the sound OpenQuatt chose here for the package.
// Without the package OpenQuatt never sends a sound, and nothing changes.
struct ChillSoundLink {
  uint8_t features = 0;                                   // oq_chill_link::kFeature* bits
  uint8_t requested = oq_chill_link::kStartupSoundKeep;  // latest sound from OpenQuatt
};
inline ChillSoundLink& chill_sound_link() {
  static ChillSoundLink s;
  return s;
}

// Presses of the on/off button while OpenQuatt is linked (packages/button.yaml). The telemetry
// carries the counter; OpenQuatt switches the unit on or off for each new press.
inline uint8_t& chill_button_presses() {
  static uint8_t presses = 0;
  return presses;
}

// --- On/off feedback ---------------------------------------------------------------------------
// A press of the on/off button shows at once what it does, before OpenQuatt (or the board) has
// switched the unit, which takes several seconds: the lights follow the new on/off and the buzzer
// plays the startup sound (on) or a short tone (off).
// Without OpenQuatt: how long a press's target is shown at most, and how long the board's reads may
// lag behind a write.
static constexpr uint32_t kChillPressShownMs = 20000;
static constexpr uint32_t kChillPressSettleMs = 6000;
// With OpenQuatt: how old its last command may be for a press to be shown (it sends every 2 s).
static constexpr uint32_t kChillCommandFreshMs = 2 * oq_chill_link::kCommandIntervalMs + 1000;

struct ChillOnOffShown {
  bool pending = false;  // without OpenQuatt: a press's target is shown
  bool on = false;
  uint32_t since_ms = 0;
  void (*sound)(bool on) = nullptr;  // set by packages/buzzer.yaml
  void (*lights)() = nullptr;        // set by packages/light.yaml: show the state now
};
inline ChillOnOffShown& chill_on_off_shown() {
  static ChillOnOffShown s;
  return s;
}

// The on/off the lights show; `known` tells whether a press can be shown at once.
// - Linked to an OpenQuatt that sends its on/off and the presses it handled (command bytes 38-39):
//   that on/off, flipped once for every press it has not handled yet. A unit that is on but idle
//   or held off counts as on.
// - Linked otherwise (an older OpenQuatt, one that takes no presses now, or no command for a few
//   seconds): OpenQuatt's on/off when it sends it, else whether the board runs. A press shows
//   nothing; OpenQuatt alone decides what it does.
// - Not linked: whether the board runs, or after a press the on/off it switches the board to, until
//   the board's reads agree.
inline bool chill_on_off(uint32_t now_ms, bool board_on, bool* known = nullptr) {
  ChillOnOffShown& s = chill_on_off_shown();
  const ChillLinkState& link = chill_link();
  if (link.ready && oq_chill_link::controller_linked(link.controller, now_ms)) {
    s.pending = false;
    const oq_chill_link::Command cmd = oq_chill_link::controller_effective_command(link.controller, now_ms);
    const bool exact = cmd.on_off != oq_chill_link::OnOff::UNKNOWN && cmd.presses_handled >= 0 &&
                       oq_chill_link::seen_within(link.controller.command_seen, now_ms, kChillCommandFreshMs);
    if (known != nullptr) *known = exact;
    if (!exact) return cmd.on_off == oq_chill_link::OnOff::UNKNOWN ? board_on : cmd.on_off == oq_chill_link::OnOff::ON;
    const uint8_t unhandled = static_cast<uint8_t>(chill_button_presses() - static_cast<uint8_t>(cmd.presses_handled));
    return (cmd.on_off == oq_chill_link::OnOff::ON) != ((unhandled & 1) != 0);
  }
  if (known != nullptr) *known = true;
  const uint32_t age = now_ms - s.since_ms;
  if (s.pending && ((s.on == board_on && age >= kChillPressSettleMs) || age >= kChillPressShownMs)) s.pending = false;
  return s.pending ? s.on : board_on;
}

// Without OpenQuatt a press switches the board itself: show its target until the board agrees.
inline void chill_on_off_target(uint32_t now_ms, bool on) {
  ChillOnOffShown& s = chill_on_off_shown();
  s.pending = true;
  s.on = on;
  s.since_ms = now_ms;
}

// Sound and lights for the on/off a press leads to.
inline void chill_on_off_feedback(bool on) {
  const ChillOnOffShown& s = chill_on_off_shown();
  if (s.sound != nullptr) s.sound(on);
  if (s.lights != nullptr) s.lights();
}
