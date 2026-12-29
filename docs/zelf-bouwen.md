# Zelf bouwen

Voor wie de firmware zelf bouwt, op een eigen board of met eigen instellingen. Met de OpenChill-printplaat is dit niet nodig.

## Eigen board

Elke ESP32 werkt, met een 3V3 RS485-transceiver (bijvoorbeeld een MAX3485) op de user-interface-poort van het control board: `B / A / G / 12V`. Voeden kan uit de 12V van die poort, via een buck naar 3V3.

## Firmware bouwen

1. Installeer [ESPHome](https://esphome.io). De CI gebruikt de versie uit [`.github/requirements-esphome.txt`](../.github/requirements-esphome.txt).
2. Kopieer `secrets.yaml.example` naar `secrets.yaml`, of voeg ontbrekende instellingen uit het voorbeeld toe aan je bestaande bestand. Zet daar geen Wi-Fi in: dat stel je op het apparaat in, zodat het bij elke build bewaard blijft.
3. Pas zo nodig de substitutions bovenin [`chill-controller.yaml`](../chill-controller.yaml) aan: de RS485-pinnen, de leds, `board` voor een andere ESP32, `link_name` en `pump_speed_percent`.
4. Bouw en flash met `esphome run chill-controller.yaml`.

Een eigen build voor een andere chip werk je zelf bij, bijvoorbeeld met `esphome run chill-controller.yaml --device chill-controller-a1b2c3.local`. Of wijs `update_manifest_url` naar je eigen manifest.

> [!IMPORTANT]
> De releases vanaf v0.5.0 zijn voor de OpenChill-printplaat. Die gebruikt andere pinnen dan de releases tot en met v0.4.8. Een controller op een ander board blijft daarom op v0.4.8 en krijgt geen update aangeboden. Wil je daar nieuwere firmware op, bouw die dan zelf met de RS485-pinnen van je board: `rs485_tx_pin`, `rs485_rx_pin` en `rs485_mode_pin`.

### Gebruiksstatistieken

De telemetriecomponent staat in `packages/telemetry.yaml` en vereist een ingevulde gebruikersnaam en een wachtwoord. De schakelaar voor het delen van statistieken staat standaard aan, maar verzending is geblokkeerd totdat de gebruiker de keuze op de controllerpagina bevestigt. De brokergegevens worden in de firmware ingebouwd en zijn daaruit te achterhalen; gebruik daarom geen persoonlijke credentials.

Als de keuze is bevestigd en de schakelaar **Technische statistieken delen** aanstaat, publiceert de controller via MQTT met TLS en certificaatcontrole op `openchill/devices/<installatie-id>/telemetry`. Voor ontvangst moeten de brokerrechten en loggingserver apart voor dit topic zijn ingericht. Zie [De webpagina van de controller](controllerpagina.md) voor de inhoud en de schakelaar.

Het interval is instelbaar met `usage_telemetry_interval` in `chill-controller.yaml`, bijvoorbeeld `"1h"` of `"30s"` voor een testbuild. Bij een mislukte verzending volgt een herpoging met hetzelfde bericht-ID, beginnend na vijf minuten en oplopend tot maximaal één uur. Bij het uitzetten wordt geen wachtrij bewaard.

## Status-leds en knop

De printplaat heeft een keten van SK6805-leds op GPIO2 (`packages/light.yaml`) en een aan/uit-knop op GPIO0 naar massa (`packages/button.yaml`, pin via `button_pin`). Wat de lampjes en de knop doen, staat bij [Lampjes en knop](printplaat.md#lampjes-en-knop).

## Testen zonder Chill: de mock

[`chill-mock.yaml`](../chill-mock.yaml) is een nep-controller: dezelfde koppeling met OpenQuatt, maar zonder RS485. Hij simuleert het water alsof de warmtepomp niet helpt: koelen warmt het cv-water op, verwarmen koelt het af. Zo zie je de watergrenzen van OpenQuatt ingrijpen. Storing, een flowfout en de waterbak zet je zelf op zijn webpagina.

Flash hem op een reserve-ESP32 op hetzelfde netwerk als OpenQuatt en koppel hem zoals een echte Chill. Zijn koppelcode staat vast in de substitutions: een testcode, niet voor echt gebruik. Releases bevatten ook `chill-mock-*.bin`.

## Webinterface ontwikkelen

Voer in `web` eerst `npm ci` en daarna `npm run dev` uit. De ontwikkelserver is bereikbaar op `http://127.0.0.1:4173/` en toont voorbeelddata. Een nieuwe start vervangt een eerdere ontwikkelserver uit dezelfde werkmap; andere servers worden niet gestopt. Een ontwikkelserver van vóór deze wijziging moet je eenmalig zelf stoppen.

## Koppelprotocol

OpenChill spreekt het chill-link-protocol van OpenQuatt, over UDP-poort 18530. De protocollogica staat in [`include/oq_chill_link_logic.h`](../include/oq_chill_link_logic.h), een ongewijzigde kopie uit OpenQuatt. Beide zijn GPL-3.0. Houd die kopie gelijk met OpenQuatt.

## Releases

Een release maken staat in [`docs/releasing.md`](releasing.md).
