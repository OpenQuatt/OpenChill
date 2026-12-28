#pragma once

#include <cstdint>
#include <vector>

#include "esphome/core/component.h"
#include "esphome/components/sensor/sensor.h"
#include "esphome/components/text_sensor/text_sensor.h"

namespace esphome {
namespace efuse_reader {

class EFuseReader : public Component {
 public:
  void set_block(uint8_t block) { this->block_ = block; }
  void add_field(sensor::Sensor *sensor, uint8_t start, uint16_t length);
  void add_hex_field(text_sensor::TextSensor *sensor, uint8_t start, uint16_t length);
  void setup() override;

 protected:
  struct BitField {
    sensor::Sensor *sensor;
    uint8_t start;
    uint16_t length;
  };
  struct HexField {
    text_sensor::TextSensor *sensor;
    uint8_t start;
    uint16_t length;
  };

  uint8_t block_{0};
  std::vector<BitField> fields_;
  std::vector<HexField> hex_fields_;
};

}  // namespace efuse_reader
}  // namespace esphome
