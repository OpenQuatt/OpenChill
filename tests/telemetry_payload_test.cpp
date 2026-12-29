#include "../components/openchill_usage_telemetry/telemetry_payload.h"
#include "../components/openchill_usage_telemetry/telemetry_policy.h"

#include <cassert>
#include <limits>
#include <string>

using esphome::openchill_usage_telemetry::TelemetrySnapshot;
using esphome::openchill_usage_telemetry::build_telemetry_payload;
using esphome::openchill_usage_telemetry::is_expected_ack;
using esphome::openchill_usage_telemetry::retry_delay;
using esphome::openchill_usage_telemetry::time_reached;
using esphome::openchill_usage_telemetry::telemetry_permitted;

constexpr bool permission_cases() {
  for (int mask = 0; mask < 16; ++mask) {
    if (telemetry_permitted(mask & 1, mask & 2, mask & 4, mask & 8) != (mask == 15)) return false;
  }
  return true;
}
static_assert(permission_cases(), "Telemetry requires a known, enabled switch and confirmed choice");

int main() {
  TelemetrySnapshot s{
      "installation", "message", "0.4.8", "software", true, 1797852849, 3704,
      111347, 40060, 57344, 5019696, 131, 37.1f, -53, 1, 0, 2, 42, true, true, "",
  };
  std::string payload;
  assert(build_telemetry_payload(s, payload));
  assert(payload ==
         "{\"installation_id\":\"installation\",\"message_id\":\"message\",\"firmware_version\":\"0.4.8\","
         "\"timestamp_s\":1797852849,\"uptime_s\":3704,\"heap_free_b\":111347,\"heap_min_free_b\":40060,"
         "\"heap_largest_block_b\":57344,\"psram_free_b\":5019696,\"loop_time_ms\":131,"
         "\"esp_internal_temp_c\":37.1,\"wifi_rssi_dbm\":-53.0,\"reset_reason\":\"software\","
         "\"hardware_revision\":\"1.0 (batch 2)\",\"hardware_serial\":42,\"openquatt_connected\":true,"
         "\"openquatt_installation_id\":null}");

  s.openquatt_installation_id = "12345678-1234-4123-8123-123456789abc";
  assert(build_telemetry_payload(s, payload));
  assert(payload.find("\"openquatt_installation_id\":\"12345678-1234-4123-8123-123456789abc\"") !=
         std::string::npos);
  s.openquatt_installation_id.clear();

  s.openquatt_connected = false;
  assert(build_telemetry_payload(s, payload));
  assert(payload.find("\"openquatt_connected\":false") != std::string::npos);
  assert(payload.find("\"openquatt_installation_id\":null") != std::string::npos);
  s.openquatt_connected_valid = false;
  s.openquatt_connected = true;
  assert(build_telemetry_payload(s, payload));
  assert(payload.find("\"openquatt_connected\":null") != std::string::npos);

  const float missing = std::numeric_limits<float>::quiet_NaN();
  s.time_valid = false;
  s.loop_time_ms = missing;
  s.esp_internal_temp_c = missing;
  s.wifi_rssi_dbm = missing;
  s.hardware_major = s.hardware_minor = s.hardware_batch = s.hardware_serial = 0;
  s.firmware_version = "v\"\\\n";
  assert(build_telemetry_payload(s, payload));
  assert(payload.find("\"firmware_version\":\"v\\\"\\\\\\u000a\"") != std::string::npos);
  assert(payload.find("\"timestamp_s\":null") != std::string::npos);
  assert(payload.find("\"loop_time_ms\":null,\"esp_internal_temp_c\":null,\"wifi_rssi_dbm\":null") != std::string::npos);
  assert(payload.find("\"hardware_revision\":null,\"hardware_serial\":null") != std::string::npos);

  s.hardware_major = 1;
  s.hardware_serial = 1024;
  assert(build_telemetry_payload(s, payload));
  assert(payload.find("\"hardware_revision\":null,\"hardware_serial\":null") != std::string::npos);
  s.firmware_version = std::string(1200, 'x');
  assert(!build_telemetry_payload(s, payload));

  assert(retry_delay(1) == 300000);
  assert(retry_delay(2) == 600000);
  assert(retry_delay(8) == 3600000);
  assert(time_reached(5, 0xFFFFFFFE));
  assert(!time_reached(0xFFFFFFFE, 5));
  assert(!is_expected_ack(-1, -1));
  assert(!is_expected_ack(7, 8));
  assert(is_expected_ack(7, 7));
}
