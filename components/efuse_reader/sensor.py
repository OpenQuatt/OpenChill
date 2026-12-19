import esphome.codegen as cg
import esphome.config_validation as cv

from esphome.components import sensor
from esphome.const import CONF_ID

from . import EFuseReader

CONF_FIELDS = "fields"
CONF_START_BIT = "start_bit"
CONF_BIT_LENGTH = "bit_length"
CONF_NAME = "name"


FIELD_SCHEMA = cv.Schema({
    cv.Required(CONF_NAME): cv.string,

    cv.Required(CONF_START_BIT):
        cv.int_range(min=0, max=255),

    cv.Required(CONF_BIT_LENGTH):
        cv.int_range(min=1, max=32),
    
    cv.GenerateID(): cv.declare_id(sensor.Sensor),
}).extend(sensor.sensor_schema(unit_of_measurement=""))


CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EFuseReader),

    cv.Required(CONF_FIELDS):
        cv.All(
            cv.ensure_list(FIELD_SCHEMA),
            cv.Length(min=1),
        ),

}).extend(cv.COMPONENT_SCHEMA)


async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])

    await cg.register_component(var, config)

    for field in config[CONF_FIELDS]:
        sens = await sensor.new_sensor(field)

        cg.add(
            var.add_field(
                sens,
                field[CONF_START_BIT],
                field[CONF_BIT_LENGTH],
            )
        )