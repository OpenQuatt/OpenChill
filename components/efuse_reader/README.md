# eFuse reader

This ESPHome component reads ESP32-S3 eFuse blocks using ESP-IDF. It only reads
eFuses; it does not program them. Other ESP32 variants and the Arduino
framework are not supported.

## Configuration

Select one block per reader instance. Multiple instances can read different
blocks. Each instance needs at least one numeric field or hex field:

```yaml
sensor:
  - platform: efuse_reader
    block: 3
    fields:
      - id: hardware_major
        start_bit: 0
        bit_length: 4
    hex_fields:
      - name: Complete user data block
        start_bit: 0
        bit_length: 256
```

`block` is required and ranges from 0 through 10. Offsets are relative to the
start of that block. Blocks 0 and 1 have 192 readable bits (0–191); blocks 2
through 10 have 256 (0–255). ESP-IDF exposes only six read registers for each
of blocks 0 and 1.

Numeric `fields` are ESPHome sensors of 1–24 bits. ESPHome sensor states are
floating point, so all values within that limit are represented exactly.
`hex_fields` are ESPHome text sensors of 1–256 bits; they can represent an
entire readable block. Values are uppercase hexadecimal without a prefix, with
leading zeroes to fill `ceil(bit_length / 4)` digits. The first configured bit
is the least significant bit of the result, regardless of byte or register
boundaries.

The shared [efuses.yaml](../../packages/efuses.yaml) selects block 3
(`ESP_EFUSE_USER_DATA`). It reads the hardware version, batch and serial
number, which are combined into the diagnostic text sensor `Hardware serial
number`. Existing configurations must add an explicit `block`; numeric fields
longer than 24 bits must use hex fields instead.

## Safety and errors

Blocks can contain system or security data. Only configure fields that are
safe to expose through ESPHome, Home Assistant and any other connected
services. The component does not log raw blocks or field values, although
other ESPHome components or logging may expose published sensor states.
Hardware read protection is respected: protected data may read as zero, so a
zero value does not prove that the block is empty.

The component reads each selected block at startup. If ESP-IDF reports a read
error, it logs the error and marks that reader as failed. It does not determine
whether eFuse data has been programmed.

## Validation

CI checks configuration boundaries and bit extraction and compiles the
controller firmware. A firmware build does not verify eFuse contents or read
behavior on physical hardware.
