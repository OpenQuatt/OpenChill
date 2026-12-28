import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import sensor, text_sensor
from esphome.components.esp32 import get_esp32_variant
from esphome.components.esp32.const import VARIANT_ESP32S3
from esphome.const import CONF_ID
from esphome.core import CORE

from . import EFuseReader

AUTO_LOAD = ["text_sensor"]

CONF_BLOCK = "block"
CONF_FIELDS = "fields"
CONF_HEX_FIELDS = "hex_fields"
CONF_START_BIT = "start_bit"
CONF_BIT_LENGTH = "bit_length"

FIELD_SCHEMA = sensor.sensor_schema(unit_of_measurement="").extend(
    {
        cv.Required(CONF_START_BIT): cv.int_range(min=0, max=255),
        cv.Required(CONF_BIT_LENGTH): cv.int_range(min=1, max=24),
    }
)

HEX_FIELD_SCHEMA = text_sensor.text_sensor_schema().extend(
    {
        cv.Required(CONF_START_BIT): cv.int_range(min=0, max=255),
        cv.Required(CONF_BIT_LENGTH): cv.int_range(min=1, max=256),
    }
)


def validate_config(config):
    if get_esp32_variant() != VARIANT_ESP32S3 or CORE.using_arduino:
        raise cv.Invalid("efuse_reader requires ESP32-S3 with ESP-IDF")

    if not config[CONF_FIELDS] and not config[CONF_HEX_FIELDS]:
        raise cv.Invalid("At least one field or hex field is required")

    block_bits = 192 if config[CONF_BLOCK] < 2 else 256
    for key in (CONF_FIELDS, CONF_HEX_FIELDS):
        for index, field in enumerate(config[key]):
            if field[CONF_START_BIT] + field[CONF_BIT_LENGTH] > block_bits:
                raise cv.Invalid(
                    f"Field exceeds block {config[CONF_BLOCK]} ({block_bits} readable bits)",
                    [key, index],
                )
    return config


CONFIG_SCHEMA = cv.All(
    cv.Schema(
        {
            cv.GenerateID(): cv.declare_id(EFuseReader),
            cv.Required(CONF_BLOCK): cv.int_range(min=0, max=10),
            cv.Optional(CONF_FIELDS, default=[]): cv.ensure_list(FIELD_SCHEMA),
            cv.Optional(CONF_HEX_FIELDS, default=[]): cv.ensure_list(HEX_FIELD_SCHEMA),
        }
    ).extend(cv.COMPONENT_SCHEMA),
    validate_config,
)


async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])
    await cg.register_component(var, config)
    cg.add(var.set_block(config[CONF_BLOCK]))

    for field in config[CONF_FIELDS]:
        sens = await sensor.new_sensor(field)
        cg.add(var.add_field(sens, field[CONF_START_BIT], field[CONF_BIT_LENGTH]))

    for field in config[CONF_HEX_FIELDS]:
        sens = await text_sensor.new_text_sensor(field)
        cg.add(var.add_hex_field(sens, field[CONF_START_BIT], field[CONF_BIT_LENGTH]))
