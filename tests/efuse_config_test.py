import importlib.util
from pathlib import Path
import sys
import unittest
from unittest.mock import PropertyMock, patch

import esphome.config_validation as cv
from esphome.core import CORE


component_dir = Path(__file__).resolve().parents[1] / "components" / "efuse_reader"
spec = importlib.util.spec_from_file_location(
    "efuse_reader", component_dir / "__init__.py", submodule_search_locations=[str(component_dir)]
)
package = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = package
spec.loader.exec_module(package)
spec = importlib.util.spec_from_file_location("efuse_reader.sensor", component_dir / "sensor.py")
component = importlib.util.module_from_spec(spec)
spec.loader.exec_module(component)


class EFuseConfigTest(unittest.TestCase):
    def setUp(self):
        self.variant = patch.object(component, "get_esp32_variant", return_value="ESP32S3")
        self.variant.start()
        self.framework = patch.object(type(CORE), "using_arduino", new_callable=PropertyMock)
        self.framework.start().return_value = False
        self.addCleanup(self.variant.stop)
        self.addCleanup(self.framework.stop)

    def test_numeric_and_hex_fields_at_block_boundaries(self):
        for block, length in ((0, 192), (1, 192), (3, 256), (10, 256)):
            with self.subTest(block=block):
                component.CONFIG_SCHEMA(
                    {
                        "block": block,
                        "fields": [{"id": "last_bit", "start_bit": length - 1, "bit_length": 1}],
                        "hex_fields": [{"id": "whole_block", "start_bit": 0, "bit_length": length}],
                    }
                )

    def test_invalid_ranges_and_missing_fields(self):
        invalid_configs = [
            {"fields": [{"start_bit": 0, "bit_length": 1}]},
            {"block": 11, "fields": [{"start_bit": 0, "bit_length": 1}]},
            {"block": 3},
            {"block": 3, "fields": [{"start_bit": 0, "bit_length": 25}]},
            {"block": 3, "hex_fields": [{"start_bit": 1, "bit_length": 256}]},
            {"block": 0, "hex_fields": [{"start_bit": 192, "bit_length": 1}]},
            {"block": 1, "fields": [{"start_bit": 191, "bit_length": 2}]},
        ]
        for config in invalid_configs:
            with self.subTest(config=config), self.assertRaises(cv.Invalid):
                component.CONFIG_SCHEMA(config)

    def test_rejects_other_variants_and_arduino(self):
        config = {"block": 3, "fields": [{"start_bit": 0, "bit_length": 1}]}
        with patch.object(component, "get_esp32_variant", return_value="ESP32C3"):
            with self.assertRaises(cv.Invalid):
                component.CONFIG_SCHEMA(config)
        with patch.object(type(CORE), "using_arduino", new_callable=PropertyMock, return_value=True):
            with self.assertRaises(cv.Invalid):
                component.CONFIG_SCHEMA(config)


if __name__ == "__main__":
    unittest.main()
