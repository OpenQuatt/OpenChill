#pragma once

#include <array>
#include <atomic>
#include <cstdint>
#include <string>

#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "mqtt_client.h"
#include "esphome/components/binary_sensor/binary_sensor.h"
#include "esphome/components/sensor/sensor.h"
#include "esphome/components/switch/switch.h"
#include "esphome/components/time/real_time_clock.h"
#include "esphome/components/web_server_base/web_server_base.h"
#include "esphome/core/component.h"
#include "esphome/core/preferences.h"
#include "esphome/core/static_task.h"

namespace esphome {
namespace openchill_usage_telemetry {

class UsageTelemetry : public Component, public AsyncWebHandler {
 public:
  void set_broker(const std::string &value) { broker_ = value; }
  void set_port(uint16_t value) { port_ = value; }
  void set_username(const std::string &value) { username_ = value; }
  void set_password(const std::string &value) { password_ = value; }
  void set_interval(uint32_t value) { interval_ = value; }
  void set_usage_switch(switch_::Switch *value) { usage_switch_ = value; }
  void set_confirmation_switch(switch_::Switch *value) { confirmation_switch_ = value; }
  void set_web_server_base(web_server_base::WebServerBase *value) { web_server_base_ = value; }
  void set_clock(time::RealTimeClock *value) { clock_ = value; }
  void set_internal_temperature(sensor::Sensor *value) { internal_temperature_ = value; }
  void set_wifi_signal(sensor::Sensor *value) { wifi_signal_ = value; }
  void set_hardware_major(sensor::Sensor *value) { hardware_major_ = value; }
  void set_hardware_minor(sensor::Sensor *value) { hardware_minor_ = value; }
  void set_hardware_batch(sensor::Sensor *value) { hardware_batch_ = value; }
  void set_hardware_serial(sensor::Sensor *value) { hardware_serial_ = value; }
  void set_openquatt_connected(binary_sensor::BinarySensor *value) { openquatt_connected_ = value; }
  bool apply_link_configuration(uint32_t session, uint32_t revision, uint8_t usage, uint8_t id_action,
                                const uint8_t *id);
  uint32_t link_configuration_ack(uint32_t session) const {
    return session == link_configuration_session_ ? link_configuration_revision_ : 0;
  }
  uint8_t link_usage_state() const;

  void setup() override;
  void loop() override;
  void dump_config() override;
  float get_setup_priority() const override { return setup_priority::LATE; }
  bool canHandle(AsyncWebServerRequest *request) const override;
  void handleRequest(AsyncWebServerRequest *request) override;

 protected:
  enum class Command : uint32_t { START = 1, CLEANUP = 2 };
  bool prepare_id_();
  bool build_payload_();
  bool ensure_worker_();
  bool notify_worker_(Command command);
  bool start_client_();
  bool cleanup_client_();
  void schedule_retry_();
  void set_enabled_(bool enabled);
  void update_permission_();
  static void worker_(void *arg);
  static void mqtt_event_(void *arg, esp_event_base_t base, int32_t event_id, void *event_data);

  std::string broker_;
  std::string username_;
  std::string password_;
  uint16_t port_{8883};
  uint32_t interval_{3600000};
  switch_::Switch *usage_switch_{nullptr};
  switch_::Switch *confirmation_switch_{nullptr};
  web_server_base::WebServerBase *web_server_base_{nullptr};
  time::RealTimeClock *clock_{nullptr};
  sensor::Sensor *internal_temperature_{nullptr};
  sensor::Sensor *wifi_signal_{nullptr};
  sensor::Sensor *hardware_major_{nullptr};
  sensor::Sensor *hardware_minor_{nullptr};
  sensor::Sensor *hardware_batch_{nullptr};
  sensor::Sensor *hardware_serial_{nullptr};
  binary_sensor::BinarySensor *openquatt_connected_{nullptr};

  uint32_t last_loop_timetag_{0};
  uint32_t max_loop_time_{0};
  float loop_time_ms_{std::numeric_limits<float>::quiet_NaN()};
  std::array<uint8_t, 16> id_bytes_{};
  ESPPreferenceObject id_preference_;
  ESPPreferenceObject linked_id_preference_;
  std::array<uint8_t, 16> linked_id_bytes_{};
  std::string linked_installation_id_;
  uint32_t link_configuration_session_{0};
  uint32_t link_configuration_revision_{0};
  uint32_t link_applied_session_{0};
  uint32_t link_applied_revision_{0};
  bool configuration_blocked_{false};
  bool id_loaded_{false};
  bool id_persisted_{false};
  std::string installation_id_;
  std::string message_id_;
  std::string topic_;
  std::string payload_;
  uint32_t next_publish_{0};
  uint32_t session_started_{0};
  uint8_t failures_{0};
  bool initial_wait_{true};
  bool connected_for_initial_wait_{false};
  bool session_{false};
  bool cleaning_{false};
  bool cleanup_result_{false};
  StaticTask worker_task_;
  StaticSemaphore_t mutex_storage_{};
  SemaphoreHandle_t mutex_{nullptr};
  esp_mqtt_client_handle_t client_{nullptr};
  bool client_started_{false};
  uint8_t stop_failures_{0};
  bool disconnect_requested_{false};
  std::atomic<bool> enabled_{false};
  std::atomic<bool> confirmed_{false};
  std::atomic<bool> cancelled_{false};
  std::atomic<bool> closing_{false};
  std::atomic<bool> starting_{false};
  std::atomic<bool> start_done_{false};
  std::atomic<bool> cleanup_done_{false};
  std::atomic<bool> succeeded_{false};
  std::atomic<bool> failed_{false};
  std::atomic<bool> connected_{false};
  std::atomic<bool> disconnected_{false};
  std::atomic<int> packet_id_{-1};
};

}  // namespace openchill_usage_telemetry
}  // namespace esphome
