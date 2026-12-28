#include <cassert>
#include <cstdint>
#include <string>

#include "../components/efuse_reader/efuse_bits.h"

using esphome::efuse_reader::extract_bits;
using esphome::efuse_reader::extract_hex;

int main() {
  uint8_t data[32] = {};
  data[0] = 0xD6;
  data[3] = 0x80;
  data[4] = 0x01;
  data[31] = 0x80;

  assert(extract_bits(data, 0, 4) == 6);
  assert(extract_bits(data, 1, 3) == 3);
  assert(extract_bits(data, 31, 2) == 3);
  assert(extract_bits(data, 255, 1) == 1);
  assert(extract_hex(data, 1, 3) == "3");
  assert(extract_hex(data, 1, 7) == "6B");
  assert(extract_hex(data, 31, 2) == "3");
  assert(extract_hex(data, 0, 12) == "0D6");
  assert(extract_hex(data, 255, 1) == "1");

  for (uint8_t i = 0; i < 32; i++) {
    data[i] = i;
  }
  assert(extract_bits(data, 0, 24) == 0x020100);
  assert(extract_hex(data, 0, 256) ==
         "1F1E1D1C1B1A191817161514131211100F0E0D0C0B0A09080706050403020100");

  data[0] = data[1] = data[2] = 0xFF;
  assert(extract_bits(data, 0, 24) == 0xFFFFFF);
}
