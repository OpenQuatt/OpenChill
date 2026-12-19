# eFuse reader

## Why a custom component?

The controller stores its hardware version, batch and serial number as
project-specific bit fields in ESP32-S3 user eFuse data. These values are used
to construct the hardware serial number exposed by the shared configuration.

Standard ESPHome components expose some device information, but not these
custom bit fields as configurable sensors. For example,
[Debug](https://esphome.io/components/debug/) reports device information
including the eFuse MAC address, and
[WiFi Info](https://esphome.io/components/text_sensor/wifi_info/) can expose
the Wi-Fi MAC address. Neither reads the project's user-data fields.

The ESPHome toolchain can compile the custom component, and ESP-IDF provides
the eFuse read API. The custom code connects that API to ESPHome sensors and
extracts the configured fields.

## What it does

At setup, the component reads the first 32 bits of `ESP_EFUSE_USER_DATA` using
`esp_efuse_read_field_blob`, extracts each configured bit field and publishes
its value to an ESPHome sensor. If the read fails, it logs an error and marks
the component as failed. It does not write or program eFuses.

The shared [base.yaml](../../base.yaml) configures:

| Sensor ID | Start bit | Length | Purpose |
|---|---:|---:|---|
| `hardware_major` | 0 | 4 | Hardware major version |
| `hardware_minor` | 4 | 4 | Hardware minor version |
| `hardware_batch` | 8 | 6 | Production batch |
| `hardware_serial` | 14 | 10 | Serial number within the batch |

The shared configuration combines these values into the diagnostic text sensor
`Hardware serial number`, formatted as `EP_HPC_V<major>_<minor>_B<batch>_<serial>`.

## Limitations

- Only the first 32 bits of user data are read. Configured fields must fit
  inside those bits; avoid a field length of 32 bits because the current mask
  calculation shifts a 32-bit value by the field length. The schema does not
  enforce these combined limits.
- ESPHome sensor states are floating-point values, so large integer fields may
  lose precision. The fields currently configured are small enough to be
  represented exactly.
- The raw 32-bit value is logged at debug level, and the extracted fields are
  logged at info level. Do not use these fields for secrets.
- The component does not validate whether the data was programmed. eFuses are
  one-time programmable; this component only reads them.

## Validation

From the repository root, `.\scripts\check-light.ps1` builds the passive profile,
which includes this component. A build does not verify the eFuse contents or
read behavior on a physical device.
