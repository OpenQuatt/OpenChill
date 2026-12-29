import importlib.util
from pathlib import Path
import unittest

import esphome.config_validation as cv


component_path = (
    Path(__file__).resolve().parents[1]
    / "components"
    / "openchill_usage_telemetry"
    / "__init__.py"
)
spec = importlib.util.spec_from_file_location("openchill_usage_telemetry", component_path)
component = importlib.util.module_from_spec(spec)
spec.loader.exec_module(component)


class TelemetryConfigTest(unittest.TestCase):
    def setUp(self):
        self.config = {
            "broker": "example.invalid",
            "username": "user",
            "password": "password",
            "usage_switch": "test_switch",
            "confirmation_switch": "test_confirmation",
            "clock": "test_clock",
            "openquatt_connected": "test_openquatt_connected",
            **{name: "test_" + name for name in component.SENSORS},
        }

    def test_credentials_are_required_and_nonempty(self):
        component.CONFIG_SCHEMA(self.config)
        for key in ("username", "password"):
            for value in (None, ""):
                with self.subTest(key=key, value=value):
                    config = self.config.copy()
                    if value is None:
                        del config[key]
                    else:
                        config[key] = value
                    with self.assertRaises(cv.Invalid):
                        component.CONFIG_SCHEMA(config)

    def test_configured_option_is_not_accepted(self):
        with self.assertRaises(cv.Invalid):
            component.CONFIG_SCHEMA({**self.config, "configured": True})

    def test_confirmation_switch_is_required(self):
        del self.config["confirmation_switch"]
        with self.assertRaises(cv.Invalid):
            component.CONFIG_SCHEMA(self.config)

    def test_openquatt_connected_requires_binary_sensor(self):
        config = component.CONFIG_SCHEMA(self.config)
        self.assertEqual(config["openquatt_connected"].type, component.binary_sensor.BinarySensor)
        del self.config["openquatt_connected"]
        with self.assertRaises(cv.Invalid):
            component.CONFIG_SCHEMA(self.config)


if __name__ == "__main__":
    unittest.main()
