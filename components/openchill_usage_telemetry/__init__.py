import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import binary_sensor, psram, sensor, socket, switch, time, web_server_base
from esphome.components.esp32 import (
    add_idf_component,
    add_idf_sdkconfig_option,
    idf_version,
    include_builtin_idf_component,
)

DEPENDENCIES = ["esp32", "network", "psram", "web_server"]

CONF_BROKER = "broker"
CONF_PORT = "port"
CONF_USERNAME = "username"
CONF_PASSWORD = "password"
CONF_INTERVAL = "interval"
CONF_USAGE_SWITCH = "usage_switch"
CONF_CONFIRMATION_SWITCH = "confirmation_switch"
CONF_CLOCK = "clock"
CONF_OPENQUATT_CONNECTED = "openquatt_connected"
SENSORS = (
    "internal_temperature",
    "wifi_signal",
    "hardware_major",
    "hardware_minor",
    "hardware_batch",
    "hardware_serial",
)

namespace = cg.esphome_ns.namespace("openchill_usage_telemetry")
UsageTelemetry = namespace.class_("UsageTelemetry", cg.Component)


def validate_config(config):
    interval = config[CONF_INTERVAL].total_milliseconds
    if not 0 < interval <= 0x7FFFFFFF:
        raise cv.Invalid("interval must be between 1 ms and 2147483647 ms")
    if not config[CONF_USERNAME] or not config[CONF_PASSWORD]:
        raise cv.Invalid("telemetry requires a username and password")
    return config


CONFIG_SCHEMA = cv.All(
    cv.Schema(
        {
            cv.GenerateID(): cv.declare_id(UsageTelemetry),
            cv.Required(CONF_BROKER): cv.string_strict,
            cv.Optional(CONF_PORT, default=8883): cv.port,
            cv.Required(CONF_USERNAME): cv.string_strict,
            cv.Required(CONF_PASSWORD): cv.sensitive(cv.string_strict),
            cv.Optional(CONF_INTERVAL, default="1h"): cv.positive_time_period_milliseconds,
            cv.Required(CONF_USAGE_SWITCH): cv.use_id(switch.Switch),
            cv.Required(CONF_CONFIRMATION_SWITCH): cv.use_id(switch.Switch),
            cv.GenerateID(web_server_base.CONF_WEB_SERVER_BASE_ID): cv.use_id(
                web_server_base.WebServerBase
            ),
            cv.Required(CONF_CLOCK): cv.use_id(time.RealTimeClock),
            cv.Required(CONF_OPENQUATT_CONNECTED): cv.use_id(binary_sensor.BinarySensor),
            **{cv.Required(name): cv.use_id(sensor.Sensor) for name in SENSORS},
        }
    ).extend(cv.COMPONENT_SCHEMA),
    validate_config,
    socket.consume_sockets(1, "openchill_usage_telemetry"),
)


async def to_code(config):
    psram.request_external_task_stack()
    if idf_version() >= cv.Version(6, 0, 0):
        add_idf_component(name="espressif/mqtt", ref="1.0.0")
    else:
        include_builtin_idf_component("mqtt")
    add_idf_sdkconfig_option("CONFIG_MBEDTLS_CERTIFICATE_BUNDLE", True)
    add_idf_sdkconfig_option("CONFIG_MBEDTLS_CERTIFICATE_BUNDLE_DEFAULT_FULL", True)
    var = cg.new_Pvariable(config["id"])
    await cg.register_component(var, config)
    for key in (CONF_BROKER, CONF_PORT, CONF_USERNAME, CONF_PASSWORD):
        cg.add(getattr(var, f"set_{key}")(config[key]))
    cg.add(var.set_interval(config[CONF_INTERVAL].total_milliseconds))
    cg.add(var.set_web_server_base(await cg.get_variable(config[web_server_base.CONF_WEB_SERVER_BASE_ID])))
    for key in (CONF_USAGE_SWITCH, CONF_CONFIRMATION_SWITCH, CONF_CLOCK, CONF_OPENQUATT_CONNECTED, *SENSORS):
        cg.add(getattr(var, f"set_{key}")(await cg.get_variable(config[key])))
