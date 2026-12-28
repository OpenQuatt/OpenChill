#pragma once

#include <algorithm>
#include <cstdint>

namespace esphome {
namespace openchill_usage_telemetry {

constexpr bool telemetry_permitted(bool usage_known, bool usage_enabled, bool confirmation_known, bool confirmed) {
  return usage_known && usage_enabled && confirmation_known && confirmed;
}

inline bool time_reached(uint32_t now, uint32_t target) {
  return static_cast<int32_t>(now - target) >= 0;
}

inline uint32_t retry_delay(uint8_t failures) {
  constexpr uint32_t minimum = 5UL * 60UL * 1000UL;
  constexpr uint32_t maximum = 60UL * 60UL * 1000UL;
  uint32_t delay = minimum;
  for (uint8_t i = 1; i < failures && delay < maximum; i++) delay = std::min(delay * 2, maximum);
  return delay;
}

inline bool is_expected_ack(int pending, int received) { return pending >= 0 && pending == received; }

}  // namespace openchill_usage_telemetry
}  // namespace esphome
