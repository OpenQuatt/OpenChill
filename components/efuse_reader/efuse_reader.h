#pragma once

#include <vector>

#include "esphome/core/component.h"
#include "esphome/components/sensor/sensor.h"

namespace esphome {
namespace efuse_reader {

class EFuseReader : public Component {
 public:

  struct BitField {
    sensor::Sensor *sensor;
    uint8_t start;
    uint8_t length;
  };

  void add_field(
      sensor::Sensor *sensor,
      uint8_t start,
      uint8_t length
  );

  void setup() override;

 protected:

  std::vector<BitField> fields_;

  uint32_t extract_bits(
      uint32_t value,
      uint8_t start,
      uint8_t length
  );

};

}  // namespace efuse_reader
}  // namespace esphome