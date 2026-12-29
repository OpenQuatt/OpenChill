#include "openchill_usage_telemetry.h"
#include "telemetry_payload.h"
#include "telemetry_policy.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <inttypes.h>
#include <limits>

#include "esp_crt_bundle.h"
#include "esp_heap_caps.h"
#include "esp_random.h"
#include "esp_system.h"
#include "esp_timer.h"
#include "esphome/components/network/util.h"
#include "esphome/core/application.h"
#include "esphome/core/hal.h"
#include "esphome/core/helpers.h"
#include "esphome/core/log.h"
#include "esphome/core/preferences.h"
#include "esphome/core/version.h"

namespace esphome {
namespace openchill_usage_telemetry {
namespace {

static const char *const TAG = "openchill.usage_telemetry";
static constexpr uint32_t INITIAL_DELAY = 90000;
static constexpr uint32_t SESSION_TIMEOUT = 30000;
static constexpr uint32_t LOOP_TIME_INTERVAL = 5000;

std::string uuid(const std::array<uint8_t, 16> &bytes) {
  char text[37];
  std::snprintf(text, sizeof(text),
                "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
                unsigned(bytes[0]), unsigned(bytes[1]), unsigned(bytes[2]), unsigned(bytes[3]),
                unsigned(bytes[4]), unsigned(bytes[5]), unsigned(bytes[6]), unsigned(bytes[7]),
                unsigned(bytes[8]), unsigned(bytes[9]), unsigned(bytes[10]), unsigned(bytes[11]),
                unsigned(bytes[12]), unsigned(bytes[13]), unsigned(bytes[14]), unsigned(bytes[15]));
  return text;
}

void random_uuid(std::array<uint8_t, 16> &bytes) {
  esp_fill_random(bytes.data(), bytes.size());
  bytes[6] = (bytes[6] & 0x0F) | 0x40;
  bytes[8] = (bytes[8] & 0x3F) | 0x80;
}

const char *reset_reason(esp_reset_reason_t reason) {
  switch (reason) {
    case ESP_RST_POWERON: return "power_on";
    case ESP_RST_EXT: return "external";
    case ESP_RST_SW: return "software";
    case ESP_RST_PANIC: return "panic";
    case ESP_RST_INT_WDT: return "interrupt_watchdog";
    case ESP_RST_TASK_WDT: return "task_watchdog";
    case ESP_RST_WDT: return "watchdog";
    case ESP_RST_DEEPSLEEP: return "deep_sleep";
    case ESP_RST_BROWNOUT: return "brownout";
    default: return "unknown";
  }
}

float sensor_value(const sensor::Sensor *source) {
  return source != nullptr && source->has_state() ? source->state : std::numeric_limits<float>::quiet_NaN();
}

}  // namespace

void UsageTelemetry::setup() {
  mutex_ = xSemaphoreCreateMutexStatic(&mutex_storage_);
  if (mutex_ == nullptr || global_preferences == nullptr) {
    ESP_LOGE(TAG, "Telemetry initialization failed");
    mark_failed();
    return;
  }
  id_preference_ = global_preferences->make_preference<std::array<uint8_t, 16>>(
      fnv1_hash("openchill_usage_telemetry_id"));
  linked_id_preference_ = global_preferences->make_preference<std::array<uint8_t, 16>>(
      fnv1_hash("openchill_linked_openquatt_id"));
  if (linked_id_preference_.load(&linked_id_bytes_) &&
      std::any_of(linked_id_bytes_.begin(), linked_id_bytes_.end(), [](uint8_t b) { return b != 0; })) {
    if ((linked_id_bytes_[6] & 0xF0) != 0x40 || (linked_id_bytes_[8] & 0xC0) != 0x80) {
      ESP_LOGE(TAG, "Stored linked OpenQuatt ID is invalid");
      configuration_blocked_ = true;
    } else {
      linked_installation_id_ = uuid(linked_id_bytes_);
    }
  }
  confirmed_.store(confirmation_switch_->has_state() && confirmation_switch_->state);
  enabled_.store(!configuration_blocked_ && telemetry_permitted(usage_switch_->has_state(), usage_switch_->state,
                                                                confirmation_switch_->has_state(), confirmed_.load()));
  usage_switch_->add_on_state_callback([this](bool) { this->update_permission_(); });
  confirmation_switch_->add_on_state_callback([this](bool state) {
    if (!state) confirmed_.store(false);
    this->update_permission_();
  });
  web_server_base_->add_handler(this);
  Component::set_interval(LOOP_TIME_INTERVAL, [this]() {
    loop_time_ms_ = static_cast<float>(max_loop_time_);
    max_loop_time_ = 0;
  });
}

bool UsageTelemetry::canHandle(AsyncWebServerRequest *request) const {
  char url[AsyncWebServerRequest::URL_BUF_SIZE];
  return request->url_to(url) == "/openchill-usage-confirmation" &&
         (request->method() == HTTP_GET || request->method() == HTTP_POST);
}

void UsageTelemetry::handleRequest(AsyncWebServerRequest *request) {
  if (request->method() == HTTP_GET) {
    request->send(200, "application/json", confirmed_.load() ? "{\"confirmed\":true}" : "{\"confirmed\":false}");
    return;
  }
  this->defer([this]() {
    if (confirmed_.load()) return;
    confirmation_switch_->turn_on();
    if (!global_preferences->sync()) {
      ESP_LOGE(TAG, "Could not persist telemetry confirmation");
      confirmation_switch_->turn_off();
      return;
    }
    confirmed_.store(true);
    this->update_permission_();
  });
  request->send(200);
}

void UsageTelemetry::update_permission_() {
  const bool enabled = !configuration_blocked_ &&
                       telemetry_permitted(usage_switch_->has_state(), usage_switch_->state,
                                           confirmation_switch_->has_state(),
                                           confirmation_switch_->state && confirmed_.load());
  if (enabled != enabled_.load()) this->set_enabled_(enabled);
}

uint8_t UsageTelemetry::link_usage_state() const {
  if (configuration_blocked_ || !usage_switch_->has_state() || !confirmation_switch_->has_state()) return 0;
  return static_cast<uint8_t>((confirmed_.load() ? 3 : 1) + (usage_switch_->state ? 1 : 0));
}

bool UsageTelemetry::apply_link_configuration(uint32_t session, uint32_t revision, uint8_t usage,
                                              uint8_t id_action, const uint8_t *id) {
  if (session == 0 || revision == 0 || usage > 2 || id_action > 2 || (id_action == 2 && id == nullptr))
    return false;
  if (session == link_configuration_session_ && revision == link_configuration_revision_) return true;
  if (session == link_applied_session_ && revision == link_applied_revision_) {
    if (session_) return false;
    configuration_blocked_ = false;
    this->update_permission_();
    link_configuration_session_ = session;
    link_configuration_revision_ = revision;
    return true;
  }
  std::array<uint8_t, 16> next_id = linked_id_bytes_;
  if (id_action == 1) next_id.fill(0);
  if (id_action == 2) {
    std::copy(id, id + next_id.size(), next_id.begin());
    if ((next_id[6] & 0xF0) != 0x40 || (next_id[8] & 0xC0) != 0x80) {
      ESP_LOGE(TAG, "Rejected invalid linked OpenQuatt ID");
      return false;
    }
  }
  const bool id_changed = next_id != linked_id_bytes_;
  if (id_changed || usage != 0 || configuration_blocked_) {
    configuration_blocked_ = true;
    this->update_permission_();
  }
  if (id_changed) {
    if (!linked_id_preference_.save(&next_id) || !global_preferences->sync()) {
      ESP_LOGE(TAG, "Could not persist linked OpenQuatt ID");
      return false;
    }
    linked_id_bytes_ = next_id;
    linked_installation_id_ = id_action == 1 ? "" : uuid(next_id);
  }
  if (usage != 0 && (!confirmed_.load() || !usage_switch_->has_state() ||
                     usage_switch_->state != (usage == 2))) {
    confirmed_.store(false);
    if (usage == 2) usage_switch_->turn_on();
    else usage_switch_->turn_off();
    confirmation_switch_->turn_on();
    if (!global_preferences->sync()) {
      ESP_LOGE(TAG, "Could not persist linked telemetry choice");
      confirmation_switch_->turn_off();
      return false;
    }
    confirmed_.store(true);
  }
  link_applied_session_ = session;
  link_applied_revision_ = revision;
  if (configuration_blocked_ && session_) return false;
  configuration_blocked_ = false;
  this->update_permission_();
  link_configuration_session_ = session;
  link_configuration_revision_ = revision;
  return true;
}

void UsageTelemetry::set_enabled_(bool enabled) {
  if (xSemaphoreTake(mutex_, portMAX_DELAY) != pdTRUE) {
    ESP_LOGE(TAG, "Could not update telemetry permission");
    enabled_.store(false);
    return;
  }
  enabled_.store(enabled);
  if (!enabled) cancelled_.store(true);
  xSemaphoreGive(mutex_);
  if (enabled) {
    initial_wait_ = false;
    next_publish_ = millis() + 1;
    failures_ = 0;
  } else {
    next_publish_ = 0;
    if (!session_) message_id_.clear();
  }
  App.wake_loop_threadsafe();
}

void UsageTelemetry::dump_config() {
  ESP_LOGCONFIG(TAG, "OpenChill usage telemetry:");
  ESP_LOGCONFIG(TAG, "  Interval: %" PRIu32 " seconds", interval_ / 1000);
}

bool UsageTelemetry::prepare_id_() {
  if (!installation_id_.empty()) return true;
  if (!id_loaded_) {
    id_persisted_ = id_preference_.load(&id_bytes_);
    if (!id_persisted_) random_uuid(id_bytes_);
    id_loaded_ = true;
  }
  if (!id_persisted_) {
    if (!id_preference_.save(&id_bytes_) || !global_preferences->sync()) {
      ESP_LOGE(TAG, "Could not persist installation ID");
      return false;
    }
    id_persisted_ = true;
  }
  if ((id_bytes_[6] & 0xF0) != 0x40 || (id_bytes_[8] & 0xC0) != 0x80) {
    ESP_LOGE(TAG, "Stored installation ID is invalid");
    return false;
  }
  installation_id_ = uuid(id_bytes_);
  topic_ = "openchill/devices/" + installation_id_ + "/telemetry";
  return true;
}

bool UsageTelemetry::build_payload_() {
  if (message_id_.empty()) {
    std::array<uint8_t, 16> bytes{};
    random_uuid(bytes);
    message_id_ = uuid(bytes);
  }
  auto now = clock_->now();
  TelemetrySnapshot snapshot{
      installation_id_, message_id_, ESPHOME_PROJECT_VERSION, reset_reason(esp_reset_reason()),
      now.is_valid(), now.timestamp, static_cast<uint64_t>(esp_timer_get_time()) / 1000000ULL,
      heap_caps_get_free_size(MALLOC_CAP_INTERNAL), heap_caps_get_minimum_free_size(MALLOC_CAP_INTERNAL),
      heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL), heap_caps_get_free_size(MALLOC_CAP_SPIRAM),
      loop_time_ms_, sensor_value(internal_temperature_), sensor_value(wifi_signal_),
      sensor_value(hardware_major_), sensor_value(hardware_minor_), sensor_value(hardware_batch_),
      sensor_value(hardware_serial_), openquatt_connected_ != nullptr && openquatt_connected_->has_state(),
      openquatt_connected_ != nullptr && openquatt_connected_->state, linked_installation_id_};
  if (!build_telemetry_payload(snapshot, payload_)) {
    ESP_LOGE(TAG, "Could not build telemetry payload");
    return false;
  }
  return true;
}

void UsageTelemetry::schedule_retry_() {
  failures_ = std::min<uint8_t>(failures_ + 1, 8);
  next_publish_ = millis() + retry_delay(failures_);
}

bool UsageTelemetry::ensure_worker_() {
  if (worker_task_.is_created()) return true;
  if (!worker_task_.create(&UsageTelemetry::worker_, "chill_telemetry", 16384, this, 4, true)) {
    ESP_LOGE(TAG, "Could not create telemetry worker");
    return false;
  }
  return true;
}

bool UsageTelemetry::notify_worker_(Command command) {
  return xTaskNotify(worker_task_.get_handle(), static_cast<uint32_t>(command), eSetValueWithOverwrite) == pdPASS;
}

void UsageTelemetry::loop() {
  const uint32_t loop_start = App.get_loop_component_start_time();
  max_loop_time_ = std::max(max_loop_time_, loop_start - last_loop_timetag_);
  last_loop_timetag_ = loop_start;
  if (start_done_.exchange(false)) starting_.store(false);
  if (cleanup_done_.exchange(false)) {
    session_ = false;
    cleaning_ = false;
    payload_.clear();
    if (cancelled_.load()) {
      message_id_.clear();
      next_publish_ = enabled_.load() ? millis() + 1 : 0;
    } else if (!enabled_.load()) {
      message_id_.clear();
      next_publish_ = 0;
    } else if (cleanup_result_) {
      message_id_.clear();
      failures_ = 0;
      next_publish_ = millis() + interval_;
      ESP_LOGD(TAG, "Telemetry acknowledged");
    } else {
      schedule_retry_();
      ESP_LOGW(TAG, "Telemetry failed; retry scheduled");
    }
  }
  if (session_) {
    if (cleaning_ || starting_.load()) return;
    if (!enabled_.load() || cancelled_.load() || !network::is_connected() || succeeded_.load() || failed_.load() ||
        time_reached(millis(), session_started_ + SESSION_TIMEOUT)) {
      if (xSemaphoreTake(mutex_, portMAX_DELAY) != pdTRUE) {
        ESP_LOGE(TAG, "Could not close telemetry session");
        return;
      }
      closing_.store(true);
      xSemaphoreGive(mutex_);
      cleanup_result_ = succeeded_.load() && enabled_.load() && !cancelled_.load();
      cleaning_ = true;
      if (!notify_worker_(Command::CLEANUP)) {
        cleaning_ = false;
        ESP_LOGE(TAG, "Could not request MQTT cleanup");
      }
    }
    return;
  }
  if (!enabled_.load() || broker_.empty() || !network::is_connected()) {
    if (initial_wait_) connected_for_initial_wait_ = false;
    return;
  }
  const uint32_t now = millis();
  if (initial_wait_ && !connected_for_initial_wait_) {
    next_publish_ = now + INITIAL_DELAY;
    connected_for_initial_wait_ = true;
  }
  if (next_publish_ == 0) next_publish_ = now + 1;
  if (!time_reached(now, next_publish_)) return;
  initial_wait_ = false;
  if (!prepare_id_() || !build_payload_() || !ensure_worker_()) {
    schedule_retry_();
    return;
  }
  succeeded_.store(false);
  failed_.store(false);
  connected_.store(false);
  disconnected_.store(false);
  cancelled_.store(false);
  closing_.store(false);
  packet_id_.store(-1);
  stop_failures_ = 0;
  disconnect_requested_ = false;
  session_started_ = now;
  session_ = true;
  starting_.store(true);
  if (!notify_worker_(Command::START)) {
    session_ = false;
    starting_.store(false);
    ESP_LOGE(TAG, "Could not start telemetry worker");
    schedule_retry_();
  }
}

bool UsageTelemetry::start_client_() {
  esp_mqtt_client_config_t config{};
  config.broker.address.hostname = broker_.c_str();
  config.broker.address.port = port_;
  config.broker.address.transport = MQTT_TRANSPORT_OVER_SSL;
  config.broker.verification.crt_bundle_attach = esp_crt_bundle_attach;
  config.credentials.client_id = installation_id_.c_str();
  config.credentials.username = username_.empty() ? nullptr : username_.c_str();
  config.credentials.authentication.password = password_.empty() ? nullptr : password_.c_str();
  config.network.timeout_ms = 10000;
  config.network.disable_auto_reconnect = true;
  config.task.stack_size = 12288;
  config.buffer.size = 1024;
  config.buffer.out_size = 1024;

  if (xSemaphoreTake(mutex_, portMAX_DELAY) != pdTRUE) return false;
  if (!enabled_.load() || cancelled_.load() || closing_.load()) {
    xSemaphoreGive(mutex_);
    return false;
  }
  client_ = esp_mqtt_client_init(&config);
  if (client_ == nullptr) {
    xSemaphoreGive(mutex_);
    ESP_LOGW(TAG, "Could not initialize MQTT client");
    return false;
  }
  esp_err_t error = esp_mqtt_client_register_event(client_, MQTT_EVENT_ANY, &UsageTelemetry::mqtt_event_, this);
  if (error == ESP_OK) error = esp_mqtt_client_start(client_);
  xSemaphoreGive(mutex_);
  if (error != ESP_OK) {
    ESP_LOGW(TAG, "Could not start MQTT client: %s", esp_err_to_name(error));
    return false;
  }
  client_started_ = true;
  return true;
}

bool UsageTelemetry::cleanup_client_() {
  if (client_ == nullptr) return true;
  if (client_started_) {
    const esp_err_t error = esp_mqtt_client_stop(client_);
    if (error != ESP_OK) {
      if (error != ESP_FAIL) {
        ESP_LOGE(TAG, "MQTT stop failed: %s", esp_err_to_name(error));
        return false;
      }
      stop_failures_++;
      if (connected_.load() && !disconnected_.load() && !disconnect_requested_) {
        esp_mqtt_client_disconnect(client_);
        disconnect_requested_ = true;
        return false;
      }
      if (stop_failures_ < 2) return false;
    }
  }
  const esp_err_t error = esp_mqtt_client_destroy(client_);
  if (error != ESP_OK) {
    ESP_LOGE(TAG, "MQTT destroy failed: %s", esp_err_to_name(error));
    return false;
  }
  client_ = nullptr;
  client_started_ = false;
  return true;
}

void UsageTelemetry::worker_(void *arg) {
  auto *self = static_cast<UsageTelemetry *>(arg);
  for (;;) {
    uint32_t value = 0;
    if (xTaskNotifyWait(0, UINT32_MAX, &value, portMAX_DELAY) != pdTRUE) continue;
    if (value == static_cast<uint32_t>(Command::START)) {
      if (!self->start_client_()) self->failed_.store(true);
      self->start_done_.store(true);
    } else if (value == static_cast<uint32_t>(Command::CLEANUP)) {
      while (!self->cleanup_client_()) vTaskDelay(pdMS_TO_TICKS(1000));
      self->cleanup_done_.store(true);
    } else {
      ESP_LOGE(TAG, "Invalid telemetry worker command");
    }
    App.wake_loop_threadsafe();
  }
}

void UsageTelemetry::mqtt_event_(void *arg, esp_event_base_t, int32_t event_id, void *event_data) {
  auto *self = static_cast<UsageTelemetry *>(arg);
  auto *event = static_cast<esp_mqtt_event_handle_t>(event_data);
  if (self == nullptr || event == nullptr) return;
  if (event_id == MQTT_EVENT_CONNECTED) {
    self->connected_.store(true);
    if (xSemaphoreTake(self->mutex_, portMAX_DELAY) != pdTRUE) {
      self->failed_.store(true);
    } else {
      int id = -1;
      if (self->enabled_.load() && !self->cancelled_.load() && !self->closing_.load())
        id = esp_mqtt_client_enqueue(event->client, self->topic_.c_str(), self->payload_.c_str(),
                                     self->payload_.size(), 1, 0, true);
      xSemaphoreGive(self->mutex_);
      if (id < 0) self->failed_.store(true);
      else self->packet_id_.store(id);
    }
  } else if (event_id == MQTT_EVENT_PUBLISHED) {
    if (is_expected_ack(self->packet_id_.load(), event->msg_id)) self->succeeded_.store(true);
  } else if (event_id == MQTT_EVENT_DISCONNECTED) {
    self->disconnected_.store(true);
    if (!self->succeeded_.load()) self->failed_.store(true);
  } else if (event_id == MQTT_EVENT_ERROR) {
    const auto *error = event->error_handle;
    if (error == nullptr) {
      ESP_LOGW(TAG, "MQTT error without transport details");
    } else if (error->error_type == MQTT_ERROR_TYPE_TCP_TRANSPORT) {
      ESP_LOGW(TAG, "MQTT transport error: errno=%d, esp_err=0x%X, tls_err=0x%X, cert_flags=0x%X",
               error->esp_transport_sock_errno, unsigned(error->esp_tls_last_esp_err),
               unsigned(error->esp_tls_stack_err), unsigned(error->esp_tls_cert_verify_flags));
    } else if (error->error_type == MQTT_ERROR_TYPE_CONNECTION_REFUSED) {
      ESP_LOGW(TAG, "MQTT connection refused: broker_code=%d", int(error->connect_return_code));
    } else {
      ESP_LOGW(TAG, "MQTT error type: %d", int(error->error_type));
    }
    self->failed_.store(true);
  }
  App.wake_loop_threadsafe();
}

}  // namespace openchill_usage_telemetry
}  // namespace esphome
