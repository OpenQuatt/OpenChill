#pragma once

#include <cstdint>
#include <string>

namespace esphome {
namespace efuse_reader {

inline uint32_t extract_bits(const uint8_t *data, uint16_t start, uint16_t length) {
  uint32_t value = 0;
  for (uint16_t i = 0; i < length; i++) {
    uint16_t bit = start + i;
    value |= static_cast<uint32_t>((data[bit / 8] >> (bit % 8)) & 1U) << i;
  }
  return value;
}

inline std::string extract_hex(const uint8_t *data, uint16_t start, uint16_t length) {
  static const char HEX[] = "0123456789ABCDEF";
  std::string value((length + 3) / 4, '0');
  for (uint16_t i = 0; i < length; i += 4) {
    uint16_t remaining = length - i;
    value[value.size() - 1 - i / 4] = HEX[extract_bits(data, start + i, remaining < 4 ? remaining : 4)];
  }
  return value;
}

}  // namespace efuse_reader
}  // namespace esphome
