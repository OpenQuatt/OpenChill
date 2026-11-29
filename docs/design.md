# OpenChill — ontwerp

Een klein, zelf-flashbaar WiFi-controllertje dat de Quatt Chill aanstuurt en samenwerkt met een
**OpenQuatt**-opstelling (de warmtepomp-controller). Wat over de Modbus-poort van de Chill bekend is,
staat met de metingen in [`chill-modbus-protocol.md`](chill-modbus-protocol.md).

## 1. Architectuur

```
[Thermostaat / Home Assistant]
        │  warmte-/koelvraag + modus
        ▼
┌─────────────────┐   WiFi   ┌─────────────────────┐
│ OpenQuatt (HCQ) │◄────────►│  OpenChill-controller │
│  warmtepomp     │  (master │  (slimme slave)       │
└───────┬─────────┘   ↕ slave)└──────────┬──────────┘
        │ RS485                            │ RS485 (115200 8E1, slave 2)
        ▼                                  ▼
   warmtepomp-ODU                     Chill control board
        └────────── gedeelde CV-waterlus ──────────┘
```

**HCQ = master, OpenChill-controller = slimme slave, control board = slave.** De controller
gehoorzaamt de master (ontvangt setpoints, rapporteert status) maar houdt **lokale fail-safe**
(master te lang weg → Chill uit). Geen domme brug: schone hiërarchie + robuust.

## 2. Hardware

Elke ESP32 (bv. ESP32-C3) + een 3V3 RS485-transceiver (MAX3485/SP3485) op een UART. Aansluiten op de
user-interface-poort van het control board (`B / A / G / 12V`). **Voeden uit de 12V van die poort**
via een 12V→3V3 buck — geen aparte voeding, één plug-in. Prototype: devkit + los RS485-moduultje.

## 3. Firmware (ESPHome)

Zelfde stack als OpenQuatt (OTA, web-UI, Home Assistant). **Principe: de zware regeling blijft op het
control board** (compressor, expansieventiel, ventilator, beveiligingen, timers). De controller stuurt
alleen setpoints + leest telemetrie, met een fail-safe watchdog. Klein en onderhoudbaar.

Firmware-updates haalt elke controller zelf op (ESPHome `update`/`ota` via `http_request`) uit de
releases van deze repo. Installeren gebeurt op de webpagina van de controller en pas als de Chill
stilstaat; OpenQuatt toont alleen dat er een update is (statusbit 7 van de link).

## 4. Netwerk-koppeling met OpenQuatt

**Gekozen: OpenQuatt chill-link** (direct, UDP op het LAN, geen HA of broker nodig). OpenQuatt
vindt de controller via status-broadcasts, koppelt met een per-apparaat koppelcode, en stuurt elke 2 s
een geauthenticeerd commando (modus + doeltemp); de controller meldt status terug (modus, flow,
storing, water-uit, waterbak). De coördinatie (interlock, vrijgave, watergrenzen) zit in OpenQuatt.
Zie de README ("Koppelen met OpenQuatt") en `include/oq_chill_link_logic.h`.

Eerder overwogen alternatieven (blijven mogelijk naast de link):
- **Home Assistant als hub:** beide ESPHome in HA; een HA-blueprint doet de coördinatie.
- **MQTT:** broker; publish/subscribe (standalone zonder HA).

Maak de controller **autonoom** (eigen thermostaat-input + fail-safe) en lever HA-integratie primair,
standalone als optie.

## 5. Samenwerking Chill ↔ warmtepomp (coördinatielaag)

De Chill en de warmtepomp delen **één CV-waterlus**. Een centrale laag (in OpenQuatt/HA) coördineert ze.
De Chill is een **binnenunit (water-lucht)** die één ruimte koelt of verwarmt; de CV-lus is zijn
warmtebron/-afvoer en de doeltemperatuur is de **kamertemperatuur** (de Chill regelt zelf op zijn
eigen ruimtesensor).

- **Koelen:** de waterwisselaar is de condensor. De Chill geeft de kamerwarmte plus compressorarbeid
  **af aan het CV-water** (water-uit warmer dan water-in). De warmtepomp buiten moet die warmte afvoeren
  (koelbedrijf); zonder die ondersteuning loopt de lus op tot de grens. De warmtepomp mag dan **niet
  verwarmen** (interlock).
- **Verwarmen:** de vierwegklep draait om; de waterwisselaar is de verdamper en de Chill **onttrekt
  warmte aan het CV-water** (lus koelt af). De warmtepomp kan de lus bijverwarmen; nooit tegelijk
  warmtepomp-koelen.
- **Kern-interlock:** nooit tegelijk warmtepomp-verwarmen én Chill-koelen (of warmtepomp-koelen én
  Chill-verwarmen) op de gedeelde lus. Eén gedeelde "systeemmodus" die beide respecteren, lost dit op.
- **Vrijgave + grenzen:** de master bepaalt of de Chill mag draaien op basis van vraag, link, foutstatus
  en een watergrens per modus: koelen stopt bij **te warm** CV-water, verwarmen bij **te koud**, met
  hysterese (eigen waarden, vanuit veiligheids-/comfortprincipes). Flow is **geen** startvoorwaarde: de
  Chill-pomp draait pas als de unit actief is en het board wacht zelf op de flow-switch voordat de
  compressor start (en meldt een storing als de flow uitblijft). Bij twijfel/communicatieverlies →
  fail-safe uit.
- **Ondersteuning (OpenQuatt, in ontwikkeling):** een Chill die koelt met draaiende compressor
  (statusvlag `running`) wordt een koelvraag voor de warmtepomp via de normale koelregeling (dauwpunt,
  flow, looptijden blijven gelden). Verwarmen van het huis gaat voor: dan koelt de Chill niet. Verwarmt
  de Chill en wordt de kring te koud, dan warmt de warmtepomp de kring bij (nooit de cv-ketel).

De controller zelf doet hiervan alleen de **uitvoering + lokale veiligheid**; de **arbitrage** zit aan
de master-kant.

## 6. Roadmap

1. Controller-firmware (deze repo): Modbus-besturing, telemetrie, fail-safe, doorstroomtest,
   ontluchten en firmware-updates. ✓
2. OpenQuatt "Chill-bewust": koppelen, coördinatie, inbedrijfstelling en ondersteuning door de
   warmtepomp. In ontwikkeling; verwarmen getest op een echte Chill.
3. Koelen testen onder OpenQuatt; waterbak halfvol/vol bevestigen. ← nu
4. Meer Chills per OpenQuatt (tot 7, waarvan een paar tegelijk actief).
5. Hardware: klein ESP32-C3 + MAX3485 + 12V→3V3 board met user-interface-connector.
6. Pilot bij andere Chill-gebruikers.
