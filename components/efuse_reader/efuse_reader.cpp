#include "efuse_reader.h"

#include "efuse_bits.h"
#include "esphome/core/log.h"

#include "esp_efuse.h"
#include "esp_err.h"

namespace esphome {
namespace efuse_reader {

static const char *const TAG = "efuse_reader";

void EFuseReader::add_field(sensor::Sensor *sensor, uint8_t start, uint16_t length) {
  this->fields_.push_back({sensor, start, length});
}

void EFuseReader::add_hex_field(text_sensor::TextSensor *sensor, uint8_t start, uint16_t length) {
  this->hex_fields_.push_back({sensor, start, length});
}

void EFuseReader::setup() {
  const uint16_t block_bits = this->block_ < 2 ? 192 : 256;
  uint8_t data[32] = {};
  const esp_efuse_desc_t desc = {static_cast<esp_efuse_block_t>(this->block_), 0, block_bits};
  const esp_efuse_desc_t *fields[] = {&desc, nullptr};

  esp_err_t result = esp_efuse_read_field_blob(fields, data, block_bits);
  if (result != ESP_OK) {
    ESP_LOGE(TAG, "Failed to read eFuse block %u: %s", this->block_, esp_err_to_name(result));
    this->mark_failed();
    return;
  }

  for (const auto &field : this->fields_) {
    field.sensor->publish_state(extract_bits(data, field.start, field.length));
  }
  for (const auto &field : this->hex_fields_) {
    field.sensor->publish_state(extract_hex(data, field.start, field.length));
  }
}

}  // namespace efuse_reader
}  // namespace esphome
