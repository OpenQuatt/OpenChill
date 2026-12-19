import esphome.codegen as cg

DEPENDENCIES = ["esp32"]
IS_PLATFORM_COMPONENT = True

efuse_info_ns = cg.esphome_ns.namespace("efuse_reader")

EFuseReader = efuse_info_ns.class_(
    "EFuseReader",
    cg.Component
)