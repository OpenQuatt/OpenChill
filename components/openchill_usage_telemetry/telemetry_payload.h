#pragma once

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>
#include <utility>

namespace esphome {
namespace openchill_usage_telemetry {

struct TelemetrySnapshot {
  std::string installation_id;
  std::string message_id;
  std::string firmware_version;
  std::string reset_reason;
  bool time_valid;
  int64_t timestamp_s;
  uint64_t uptime_s;
  size_t heap_free_b;
  size_t heap_min_free_b;
  size_t heap_largest_block_b;
  size_t psram_free_b;
  float loop_time_ms;
  float esp_internal_temp_c;
  float wifi_rssi_dbm;
  float hardware_major;
  float hardware_minor;
  float hardware_batch;
  float hardware_serial;
  bool openquatt_connected_valid;
  bool openquatt_connected;
  std::string openquatt_installation_id;
};

inline void append_string(std::string &output, const std::string &value) {
  output += '"';
  for (unsigned char c : value) {
    if (c == '"' || c == '\\') {
      output += '\\';
      output += static_cast<char>(c);
    } else if (c < 0x20) {
      char escaped[7];
      std::snprintf(escaped, sizeof(escaped), "\\u%04x", unsigned(c));
      output += escaped;
    } else {
      output += static_cast<char>(c);
    }
  }
  output += '"';
}

inline bool append_number(std::string &output, float value, unsigned decimals) {
  if (!std::isfinite(value)) {
    output += "null";
    return true;
  }
  char text[48];
  const int length = std::snprintf(text, sizeof(text), "%.*f", int(decimals), double(value));
  if (length < 0 || static_cast<size_t>(length) >= sizeof(text)) return false;
  output += text;
  return true;
}

inline bool valid_field(float value, unsigned max) {
  return std::isfinite(value) && value >= 0 && value <= max && std::floor(value) == value;
}

inline bool build_telemetry_payload(const TelemetrySnapshot &s, std::string &output) {
  std::string result;
  result.reserve(512);
  result += "{\"installation_id\":";
  append_string(result, s.installation_id);
  result += ",\"message_id\":";
  append_string(result, s.message_id);
  result += ",\"firmware_version\":";
  append_string(result, s.firmware_version);
  result += ",\"timestamp_s\":";
  result += s.time_valid ? std::to_string(s.timestamp_s) : "null";
  result += ",\"uptime_s\":" + std::to_string(s.uptime_s);
  result += ",\"heap_free_b\":" + std::to_string(s.heap_free_b);
  result += ",\"heap_min_free_b\":" + std::to_string(s.heap_min_free_b);
  result += ",\"heap_largest_block_b\":" + std::to_string(s.heap_largest_block_b);
  result += ",\"psram_free_b\":" + std::to_string(s.psram_free_b);
  result += ",\"loop_time_ms\":";
  if (!append_number(result, s.loop_time_ms, 0)) return false;
  result += ",\"esp_internal_temp_c\":";
  if (!append_number(result, s.esp_internal_temp_c, 1)) return false;
  result += ",\"wifi_rssi_dbm\":";
  if (!append_number(result, s.wifi_rssi_dbm, 1)) return false;
  result += ",\"reset_reason\":";
  append_string(result, s.reset_reason);
  result += ",\"hardware_revision\":";
  if (valid_field(s.hardware_major, 15) && valid_field(s.hardware_minor, 15) &&
      valid_field(s.hardware_batch, 63) && valid_field(s.hardware_serial, 1023) &&
      (s.hardware_major != 0 || s.hardware_minor != 0 || s.hardware_batch != 0 || s.hardware_serial != 0)) {
    char revision[32];
    std::snprintf(revision, sizeof(revision), "%u.%u (batch %u)", unsigned(s.hardware_major),
                  unsigned(s.hardware_minor), unsigned(s.hardware_batch));
    append_string(result, revision);
  } else {
    result += "null";
  }
  result += ",\"hardware_serial\":";
  if (valid_field(s.hardware_serial, 1023) && s.hardware_serial != 0)
    result += std::to_string(unsigned(s.hardware_serial));
  else
    result += "null";
  result += ",\"openquatt_connected\":";
  result += s.openquatt_connected_valid ? (s.openquatt_connected ? "true" : "false") : "null";
  result += ",\"openquatt_installation_id\":";
  if (s.openquatt_installation_id.empty())
    result += "null";
  else
    append_string(result, s.openquatt_installation_id);
  result += '}';
  if (result.size() > 1024) return false;
  output = std::move(result);
  return true;
}

}  // namespace openchill_usage_telemetry
}  // namespace esphome
