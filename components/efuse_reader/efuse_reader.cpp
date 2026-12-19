#include "efuse_reader.h"

#include "esphome/core/log.h"

#include "esp_efuse.h"
#include "esp_efuse_table.h"

#include <cinttypes>

namespace esphome {
namespace efuse_reader {

static const char *const TAG = "efuse_reader";


void EFuseReader::add_field(
    sensor::Sensor *sensor,
    uint8_t start,
    uint8_t length
) {
  fields_.push_back({sensor, start, length});
}


uint32_t EFuseReader::extract_bits(
    uint32_t value,
    uint8_t start,
    uint8_t length
) {
  uint32_t mask = (1UL << length) - 1;

  return (value >> start) & mask;
}


void EFuseReader::setup() {

  ESP_LOGCONFIG(TAG, "Reading eFuse data");

  uint32_t efuse_value = 0;

  esp_err_t result = esp_efuse_read_field_blob(
      ESP_EFUSE_USER_DATA,
      &efuse_value,
      32
  );

  if (result != ESP_OK) {
    ESP_LOGE(TAG, "Failed to read eFuse");
    this->mark_failed();
    return;
  }

  ESP_LOGD(TAG, "eFuse: 0x%08X" PRIX32, efuse_value);

  for (auto &field : fields_) {

    uint32_t value = extract_bits(
        efuse_value,
        field.start,
        field.length
    );

    field.sensor->publish_state(value);

    ESP_LOGI(
        TAG,
        "Field at bit %u (%u bits): %u" PRIu32,
        field.start,
        field.length,
        value
    );
  }
}

}  // namespace efuse_reader
}  // namespace esphome