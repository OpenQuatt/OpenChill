#pragma once

#include <array>
#include <cmath>
#include <cstdio>
#include <string>

#include "esp_random.h"
#include "esphome/components/mqtt/mqtt_client.h"
#include "esphome/core/hal.h"
#include "esphome/core/helpers.h"
#include "esphome/core/log.h"
#include "esphome/core/preferences.h"

namespace openchill {

class UsageTelemetry {
 public:
  void stop(esphome::mqtt::MQTTClientComponent &mqtt) {
    mqtt.disable();
    this->active_ = false;
    this->connected_ = false;
  }

  void tick(esphome::mqtt::MQTTClientComponent &mqtt, bool configured, bool enabled,
            float major, float minor, float batch, float serial, float loop_time) {
    if (!configured || !enabled) {
      if (this->active_) this->stop(mqtt);
      return;
    }

    if (!this->active_) {
      if (!this->prepare_id_()) return;
      mqtt.set_client_id(this->installation_id_);
      mqtt.enable();
      this->active_ = true;
    }

    if (!mqtt.is_connected()) {
      this->connected_ = false;
      return;
    }

    const uint32_t now = esphome::millis();
    if (!this->connected_) {
      this->connected_ = true;
      this->next_publish_ = now + INITIAL_DELAY_MS;
    }
    if (static_cast<int32_t>(now - this->next_publish_) < 0) return;

    char revision[64] = "null";
    char serial_value[16] = "null";
    if (valid_field_(major, 15) && valid_field_(minor, 15) && valid_field_(batch, 63) &&
        valid_field_(serial, 1023)) {
      if (major != 0 || minor != 0 || batch != 0 || serial != 0) {
        std::snprintf(revision, sizeof(revision), "\"%u.%u (batch %u)\"",
                      static_cast<unsigned>(major), static_cast<unsigned>(minor), static_cast<unsigned>(batch));
      }
      if (serial != 0) std::snprintf(serial_value, sizeof(serial_value), "%u", static_cast<unsigned>(serial));
    }
    char loop_value[32] = "null";
    if (std::isfinite(loop_time) && loop_time >= 0 && loop_time < 1000000000.0f)
      std::snprintf(loop_value, sizeof(loop_value), "%.0f", static_cast<double>(loop_time));

    char payload[256];
    const int size = std::snprintf(payload, sizeof(payload),
        "{\"installation_id\":\"%s\",\"hardware_revision\":%s,\"hardware_serial\":%s,\"loop_time_ms\":%s}",
        this->installation_id_.c_str(), revision, serial_value, loop_value);
    if (size < 0 || static_cast<size_t>(size) >= sizeof(payload)) {
      ESP_LOGE("usage_telemetry", "Telemetry payload does not fit");
      this->next_publish_ = now + RETRY_DELAY_MS;
      return;
    }
    const std::string topic = "openchill/devices/" + this->installation_id_ + "/telemetry";
    if (mqtt.publish(topic.c_str(), payload, static_cast<size_t>(size), 1, false)) {
      this->next_publish_ = now + INTERVAL_MS;
    } else {
      ESP_LOGW("usage_telemetry", "Could not queue telemetry; retrying");
      this->next_publish_ = now + RETRY_DELAY_MS;
    }
  }

 private:
  //static constexpr uint32_t INITIAL_DELAY_MS = 90UL * 1000UL;
  static constexpr uint32_t INITIAL_DELAY_MS = 1UL * 1000UL;
  static constexpr uint32_t RETRY_DELAY_MS = 5UL * 60UL * 1000UL;
  //static constexpr uint32_t INTERVAL_MS = 60UL * 60UL * 1000UL;
  static constexpr uint32_t INTERVAL_MS = 30UL * 1000UL;

  static bool valid_field_(float value, unsigned max) {
    return std::isfinite(value) && value >= 0 && value <= max && std::floor(value) == value;
  }

  bool prepare_id_() {
    if (!this->installation_id_.empty()) return true;
    auto preference = esphome::global_preferences->make_preference<std::array<uint8_t, 16>>(
        esphome::fnv1_hash("openchill_usage_telemetry_id"));
    if (!this->id_loaded_) {
      if (preference.load(&this->id_bytes_)) {
        this->id_persisted_ = true;
      } else {
        esp_fill_random(this->id_bytes_.data(), this->id_bytes_.size());
        this->id_bytes_[6] = (this->id_bytes_[6] & 0x0F) | 0x40;
        this->id_bytes_[8] = (this->id_bytes_[8] & 0x3F) | 0x80;
      }
      this->id_loaded_ = true;
    }
    if (!this->id_persisted_) {
      if (!preference.save(&this->id_bytes_) || !esphome::global_preferences->sync()) {
        ESP_LOGE("usage_telemetry", "Could not persist installation ID");
        return false;
      }
      this->id_persisted_ = true;
    }
    const auto &bytes = this->id_bytes_;
    if ((bytes[6] & 0xF0) != 0x40 || (bytes[8] & 0xC0) != 0x80) {
      ESP_LOGE("usage_telemetry", "Stored installation ID is invalid");
      return false;
    }
    char uuid[37];
    std::snprintf(uuid, sizeof(uuid), "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
                  static_cast<unsigned>(bytes[0]), static_cast<unsigned>(bytes[1]), static_cast<unsigned>(bytes[2]),
                  static_cast<unsigned>(bytes[3]), static_cast<unsigned>(bytes[4]), static_cast<unsigned>(bytes[5]),
                  static_cast<unsigned>(bytes[6]), static_cast<unsigned>(bytes[7]), static_cast<unsigned>(bytes[8]),
                  static_cast<unsigned>(bytes[9]), static_cast<unsigned>(bytes[10]), static_cast<unsigned>(bytes[11]),
                  static_cast<unsigned>(bytes[12]), static_cast<unsigned>(bytes[13]), static_cast<unsigned>(bytes[14]),
                  static_cast<unsigned>(bytes[15]));
    this->installation_id_ = uuid;
    return true;
  }

  std::string installation_id_;
  std::array<uint8_t, 16> id_bytes_{};
  uint32_t next_publish_{0};
  bool id_loaded_{false};
  bool id_persisted_{false};
  bool active_{false};
  bool connected_{false};
};

inline UsageTelemetry &usage_telemetry() {
  static UsageTelemetry telemetry;
  return telemetry;
}

}  // namespace openchill
