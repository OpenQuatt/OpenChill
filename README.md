# OpenChill [![License: GPL v3](https://img.shields.io/badge/license-GPLv3-007ec6)](LICENSE)

OpenChill is open-source ESPHome-firmware voor de **Quatt Chill**. Een kleine controller op de RS485-poort van de Chill geeft je lokaal inzicht en lokale bediening, en laat de Chill samenwerken met je warmtepomp onder [OpenQuatt](https://github.com/OpenQuatt/OpenQuatt).

> [!IMPORTANT]
> OpenChill is een **open-sourceproject op best-effortbasis** in een **vroege, experimentele fase**. Ontwikkeling, documentatie en ondersteuning komen uit de community, naar beschikbare tijd; er is geen gegarandeerde responstijd of individuele ondersteuning. Een update van de fabrikant kan het protocol breken.

> [!WARNING]
> OpenChill is community-firmware voor gebruikers met enig technisch inzicht. Gebruik het bewust en test wijzigingen stap voor stap.
>
> De Quatt Chill bevat een compressor met **R290 (propaan)**. Test aansturing alleen met water dat kan circuleren en onder toezicht. Het control board van de Chill heeft eigen beveiligingen en blijft de baas; forceer niets.
>
> Gebruik van OpenChill kan gevolgen hebben voor de commerciële garantie van Quatt. Raadpleeg de [actuele Quatt-voorwaarden](https://www.quatt.io/algemene-voorwaarden); je wettelijke rechten staan daar los van.

> [!NOTE]
> **Niet gelieerd aan Quatt.** OpenChill is een onafhankelijk project. "Quatt" en "Quatt Chill" zijn merken van hun eigenaar en worden hier alleen gebruikt om compatibiliteit te beschrijven.

## Inhoud

- [Wat doet OpenChill?](#wat-doet-openchill)
- [Hoe het in elkaar zit](#hoe-het-in-elkaar-zit)
- [Hardware](#hardware)
- [Installeren](#installeren)
- [Koppelen met OpenQuatt](#koppelen-met-openquatt)
- [De webpagina van de controller](#de-webpagina-van-de-controller)
- [Doorstroomtest en ontluchten](#doorstroomtest-en-ontluchten)
- [Veiligheid](#veiligheid)
- [Firmware-updates](#firmware-updates)
- [Testen zonder Chill: de mock](#testen-zonder-chill-de-mock)
- [Status-leds](#status-leds)
- [Zelf bouwen en releases](#zelf-bouwen-en-releases)
- [Documentatie](#documentatie)

## Wat doet OpenChill?

- **Bediening:** aan/uit, koelen of verwarmen, doeltemperatuur (16–31 °C), ventilatorstand (laag / normaal / hoog) en pompsnelheid.
- **Inzicht:** water in en uit, ruimtetemperatuur en luchtvochtigheid, luchtspiraal, pers- en zuiggas, zuigdruk, ventilator- en pomptoerental, expansieventiel, compressor, vierwegklep, magneetklep, flowschakelaar, waterbak (in orde / halfvol / vol / ontbreekt), storingen en beveiligingen, en waarom de compressor het laatst stopte.
- **Samenwerken met OpenQuatt:** OpenQuatt vindt de controller op het netwerk, koppelt met een code en stuurt hem aan. OpenQuatt bewaakt de watergrenzen, laat de warmtepomp meekoelen of de kring bijverwarmen, en houdt de Chill uit als het huis het tegenovergestelde vraagt.
- **Inbedrijfstelling:** een doorstroomtest en ontluchten via OpenQuatt, voor een nieuwe of opnieuw aangesloten Chill.
- **Comfort:** de ventilator gaat op laag zolang de compressor stilstaat, zodat de Chill geen koude lucht blaast tijdens zijn wachttijd.
- **Veiligheid:** een fail-safe die de Chill uitzet als de master wegvalt, en een eigen vorstbewaking voor de waterkant.
- **Updates:** de controller kijkt zelf op GitHub of er nieuwe firmware is; installeren doe je met één knop, en dat gebeurt pas als de Chill stilstaat.
- **Home Assistant:** alle waarden en bediening via de ESPHome-API, naast of zonder OpenQuatt.

De zware regeling (compressor, expansieventiel, ventilator, beveiligingen en tijden) blijft op het control board van de Chill. OpenChill stuurt alleen setpoints en leest de rest.

## Hoe het in elkaar zit

```
OpenQuatt (master) ──LAN, UDP 18530──► OpenChill-controller ──RS485──► Chill control board
  (warmtepomp)       chill-link          (deze firmware)          115200 8E1, slave 2
```

De master (OpenQuatt, of Home Assistant) beslist over de modus en bewaakt de gedeelde waterkring: nooit tegelijk warmtepomp-verwarmen en Chill-koelen, of andersom. OpenChill voert uit en bewaakt lokaal. Zie [`docs/design.md`](docs/design.md).

## Hardware

Er komt een eigen printplaat voor OpenChill; die is nog in ontwikkeling.

Tot die er is, kun je een OpenQuatt [Heatpump Controller Q-edition](https://electropaultje.nl/product/heatpump-controller-q-edition/) gebruiken: sluit poort **MODBUS1** aan op de user-interface-poort van het control board van de Chill (`B / A / G / 12V`). De standaardpinnen in de firmware en de kant-en-klare releases (**ESP32-S3**) passen daarop. Met een ander ESP32-board bouw en werk je de firmware zelf bij; zie [Zelf bouwen](#zelf-bouwen-en-releases).

## Installeren

1. Download `openchill-vX.Y.Z.factory.bin` uit [Releases](../../releases) en flash hem over USB, bijvoorbeeld met [web.esphome.io](https://web.esphome.io).
2. Stel Wi-Fi in: verbind met het netwerk `chill-controller setup` (captive portal), of stel het over USB in (Improv). De controller bewaart het Wi-Fi in zijn eigen geheugen; het blijft bij updates staan.
3. Open de webpagina van de controller op zijn IP-adres, of voeg hem toe aan Home Assistant.

Elke controller krijgt een eigen naam: `chill-controller-` plus de laatste 6 tekens van zijn MAC-adres, bijvoorbeeld `chill-controller-a1b2c3`. Zo houd je meerdere Chills uit elkaar in je router en in Home Assistant.

## Koppelen met OpenQuatt

> [!NOTE]
> De Chill-ondersteuning in OpenQuatt is nog in ontwikkeling en zit nog niet in een OpenQuatt-release.

OpenChill spreekt het **chill-link**-protocol van OpenQuatt (UDP-poort 18530 op het lokale netwerk). De protocollogica staat in [`include/oq_chill_link_logic.h`](include/oq_chill_link_logic.h): een ongewijzigde kopie uit OpenQuatt (beide GPL-3.0). Houd die kopie gelijk met OpenQuatt.

1. Zet in OpenQuatt **Instellingen → Chill → Chill-ondersteuning** aan. Binnen enkele seconden verschijnt de controller onder **Chill toevoegen**, met als naam `Chill` plus hetzelfde MAC-achtervoegsel, bijvoorbeeld `Chill a1b2c3`.
2. Klik **Koppelen** en vul de **koppelcode** in. Die staat bovenaan de webpagina van de controller (*Koppelcode (OpenQuatt)*). De code wordt per apparaat eenmalig gemaakt en bewaard; een vaste code kan via de substitution `pairing_code`.
3. OpenQuatt opent daarna de Chill-tab met de **inbedrijfstelling**: is de Chill al aangesloten en werkend, of nieuw? Bij "al aangesloten" volgt een korte controle en een doorstroomtest (ongeveer 2 minuten); bij "nieuw" eerst ontluchten (10 tot 15 minuten). Pas daarna zet OpenQuatt de Chill in.

Gekoppeld stuurt OpenQuatt elke 2 s een geauthenticeerd commando: modus, doeltemperatuur en ventilatorstand. De controller meldt terug:

- **status:** actieve modus, flow, of de compressor draait, storing, water uit, waterbak, naam, firmwareversie en of er een update is;
- **meetwaarden** voor de Chill-pagina van OpenQuatt, zolang OpenQuatt hem aanstuurt: water in, ruimte, luchtspiraal, pers- en zuiggas, zuigdruk, ventilator- en pomptoerental, luchtvochtigheid, ventilatorstand, klepstanden, expansieventiel, de stand van doorstroomtest en ontluchten, en waarom de Chill uit staat of wacht (zie hieronder).

Als storing telt: het board antwoordt niet, een van de storingsregisters is niet 0, bedrijfsstatus 9, of de vorstbewaking houdt de Chill uit. OpenQuatt houdt de Chill dan uit.

Bij de meetwaarden stuurt de controller ook de **reden** mee, met hoe lang die al speelt. OpenQuatt toont die op de Chill-kaart met wat je kunt doen. Er zijn zes redenen:

| Reden | Wanneer | Storing? |
|---|---|---|
| geen antwoord | het board antwoordt niet over RS485 | ja |
| storing van de unit | een storingsregister is niet 0, of bedrijfsstatus 9 | ja |
| vergrendeld | het board meldt een vergrendelde beveiliging (bit 12) | ja |
| wacht na vorstbeveiliging | de vorstbewaking houdt de Chill uit tot hij gerust heeft en de waterkant warm is | ja |
| pauze na 2x vorst | de vorstbewaking houdt de Chill uit tot 30 minuten na de eerste keer; de controller stuurt mee hoeveel minuten dat nog is | ja |
| wacht op een beveiliging | de Chill staat aan, maar het board houdt een tijdelijke beveiliging vast (bedrijfsstatus 7, bijvoorbeeld bij te weinig flow) | nee |

## De webpagina van de controller

De eigen OpenChill-interface toont voorlopig alleen de koppelcode en werkt zonder
internet. Het dashboard is alleen-lezen; bij verbindingsverlies verdwijnt de oude
waarde en probeert de browser automatisch opnieuw te verbinden.

Via **Open standaardinterface** blijft de bestaande ESPHome-interface bereikbaar.
Die downloadt JavaScript van `oi.esphome.io` en heeft dus internet nodig. Daar
blijven de bestaande bediening en firmwarefuncties beschikbaar:

| Onderdeel | Wat je ermee doet |
|---|---|
| **Koppelen met OpenQuatt** (bovenaan) | koppelcode, controller-id en of OpenQuatt verbonden is |
| Aan-uit, Chill mode, Cooling / Heating target | de Chill rechtstreeks bedienen (zonder OpenQuatt, of via Home Assistant) |
| **Ventilatorstand** | laag / normaal / hoog; gekoppeld bepaalt OpenQuatt de stand |
| **Ventilator laag als compressor stilstaat** | standaard aan: geen koude lucht tijdens de wachttijd van de compressor |
| **Pompsnelheid** | 5–100 %, standaard 10 %, bewaard (andere beginwaarde via substitution `pump_speed_percent`). Lager is stiller, maar geeft minder flow; zie hieronder |
| **Doorstroomtest starten** / *Doorstroomtest* | de test los starten en het resultaat zien |
| *Ontluchten* | de stand tijdens het ontluchten vanuit OpenQuatt |
| **Vorstbewaking resetten** | de eigen vorstbewaking terugzetten, als de oorzaak verholpen is. Een vorstbit die het board nog vasthoudt, telt daarna niet opnieuw |
| **Firmware** (onderaan) | versie en updates; zie [Firmware-updates](#firmware-updates) |
| *Laatste stop* | wanneer en waarom de compressor het laatst stopte |
| Diagnose | alle meetwaarden van het board, uptime en verbindingsverlies met OpenQuatt |

**Pompsnelheid:** zit de inlaat van de Chill op de aanvoer en de uitlaat op de retour, dan duwen de pompen van de warmtepomp het meeste water door de Chill. Op een eigen Chill gaven 5, 10 en 25 % allemaal genoeg flow, met en zonder draaiende warmtepomppompen; ook op 5 % draait de pomp nog ongeveer 3.760 rpm. De standaard van 10 % houdt wat marge. Blijft de flowschakelaar open op een lage stand, controleer dan eerst of de Chill niet omgekeerd is aangesloten: dan duwt zijn pomp tegen de warmtepomp in. Een lagere snelheid geeft bij verwarmen ook een koudere waterkant, en dus eerder vorstbeveiliging. Het board laat de pomp alleen draaien als de Chill actief is.

## Doorstroomtest en ontluchten

Beide gebruiken de handmatige modus van het board. De compressor blijft daarbij gegarandeerd uit.

- **Doorstroomtest:** de controller zet de Chill uit, wacht tot de compressor stilstaat, opent alleen de klep aan de waterkant en laat de Chill-pomp 60 s op 50 % draaien. Geslaagd als de flowschakelaar de laatste 20 s dicht was en de pomp draaide. OpenQuatt vraagt hem aan in de inbedrijfstelling; los start je hem op de webpagina.
- **Ontluchten:** OpenQuatt laat zijn eigen pomp rondpompen (servicemodus, ontluchten) en vraagt de controller om de ontluchtstand: compressor en Chill-pomp uit, de klep aan de waterkant eerst dicht en daarna open. Stopt zodra OpenQuatt het niet meer vraagt (binnen 30 s), bij een storing of na 20 minuten.

Afbreken, een storing, de vorstbewaking of een herstart zetten het board direct terug naar de normale regeling. De metingen staan in [`docs/chill-modbus-protocol.md`](docs/chill-modbus-protocol.md).

## Veiligheid

- **Fail-safe:** zwijgt OpenQuatt langer dan 30 s, dan zet de controller de Chill uit. Zonder OpenQuatt-koppeling geldt de Home Assistant-watchdog: weg langer dan `watchdog_timeout` (standaard 150 s) betekent uit.
- **Na een herstart** staat de Chill eerst uit en de handmatige modus van het board terug op normaal.
- **Vorstbewaking:** bij verwarmen verdampt de waterkant. Stopt het board de compressor met een vorstbeveiliging, dan houdt de controller de Chill uit tot de compressor 3 minuten rust heeft gehad en de waterkant (T7) weer minstens 7 °C is. Hij wacht niet tot het board zijn vorstbit wist: op een eigen Chill hield het board die bit ruim 25 minuten vast terwijl de waterkant al 24 °C was. Wanneer de compressor weer start, beslist het board daarna zelf. Omdat de bit kan blijven staan, telt de controller het ook als vorstbeveiliging als het board een run stopt die met de bit al aan begon, terwijl de waterkant koud is (T7 onder 7 °C of onbekend). Na twee keer blijft hij uit tot 30 minuten na de eerste keer. Meldt het board een vergrendelde beveiliging (beveiligingen bit 12; op onze unit nog niet gezien), dan blijft de Chill uit zolang die staat.
- **Het board blijft de baas:** OpenChill schrijft alleen aan/uit, modus, doeltemperaturen, ventilatorstand, pompsnelheid en (voor de doorstroomtest en het ontluchten) de handmatige modus met alleen de klep aan de waterkant.

## Firmware-updates

De controller kijkt elke 6 uur of er op GitHub een nieuwere release is (het manifest `openchill.manifest.json` van de laatste release). Onder **Firmware** op de webpagina zie je de stand:

- **Actueel (x.y.z)**, of **Versie x.y.z beschikbaar**;
- **Firmware bijwerken** installeert de nieuwe versie zodra de Chill stilstaat: compressor uit, geen doorstroomtest en geen ontluchten. Draait hij nog, dan staat er "wacht tot de Chill stilstaat";
- **Op updates controleren** kijkt meteen.

Na het installeren herstart de controller; de Chill gaat daarna vanzelf verder. OpenQuatt toont bij de controller "Update beschikbaar", maar installeert zelf niets. Wi-Fi en de koppelcode blijven staan.

Updates vanaf GitHub werken met de releasebuilds (ESP32-S3). Een eigen build voor een andere chip bijwerken doe je zelf (`esphome run chill-controller.yaml --device chill-controller-a1b2c3.local`), of wijs `update_manifest_url` naar je eigen manifest.

## Testen zonder Chill: de mock

[`chill-mock.yaml`](chill-mock.yaml) is een nep-Chill-controller: dezelfde chill-link-koppeling, maar zonder RS485. Water uit wordt gesimuleerd alsof de warmtepomp niet helpt: koelen warmt het cv-water op, verwarmen koelt het af, zodat je de watergrenzen van OpenQuatt ziet ingrijpen. Flow is er alleen zolang de mock aan staat. Storing, een flowfout en de waterbak zet je zelf op de webpagina van de mock.

Flash hem op een reserve-ESP32 op hetzelfde netwerk als OpenQuatt en koppel hem zoals een echte Chill. Zijn koppelcode staat vast in de substitutions: een testcode, niet voor echt gebruik. Releases bevatten ook `chill-mock-*.bin`.

## Status-leds

Op een HCQ (en elk board met twee leds; pinnen via substitutions):

- **rood** brandt zodra de firmware draait;
- **oranje** brandt zolang de Chill aan staat (koelen of verwarmen).

Brandt de rode led niet terwijl de firmware draait, dan is hij waarschijnlijk actief-laag: zet `status_led_red_inverted` / `status_led_orange_inverted` op `true`.

## Zelf bouwen en releases

1. Installeer [ESPHome](https://esphome.io) (CI gebruikt de versie uit [`.github/requirements-esphome.txt`](.github/requirements-esphome.txt)) en Node.js 20.
2. Voer in `web` eerst `npm ci` en daarna `npm run build` uit. Dit maakt de niet-gecommitteerde bestanden in `web/dist` die ESPHome in de firmware opneemt.
3. Kopieer `secrets.yaml.example` naar `secrets.yaml`. Zet daar geen Wi-Fi in: dat stel je op het apparaat in, zodat het bij elke build bewaard blijft.
4. Pas zo nodig de substitutions bovenin `chill-controller.yaml` aan: RS485-pinnen, leds, `board` voor een andere ESP32, `link_name`, `pump_speed_percent`.
5. `esphome run chill-controller.yaml`.

Na wijzigingen aan de webapp moet `npm run build` in `web` opnieuw worden uitgevoerd
voordat je de firmware bouwt. `npm test` bouwt de bestanden ook en test de interface
en ontwikkelserver. Met `npm run dev` start je de lokale ontwikkelomgeving op
`http://127.0.0.1:4173/`; de koppelcode daar is gesimuleerd. De ontwikkelserver werkt
niet als proxy voor een echt apparaat. CI en de releaseworkflow bouwen de webbestanden
zelf voordat ze de firmware compileren.

Het dashboard gebruikt de gedocumenteerde ESPHome-eventstream `/events`. De
standaardinterface en web-API blijven bestuurbaar: het alleen-lezen karakter geldt
uitsluitend voor het OpenChill-dashboard. De bestaande webserver heeft geen
authenticatie; gebruik hem alleen in een vertrouwd netwerk en stel hem niet bloot
aan internet.

Een eigen board heeft een 3V3 RS485-transceiver nodig (bijvoorbeeld MAX3485) op de user-interface-poort van het control board; voeden kan uit de **12V** van die poort via een 12V→3V3 buck.

**Release maken:** zet de nieuwe versie in `chill-controller.yaml` (`esphome.project.version`), schrijf de release notes in `docs/releases/vX.Y.Z.md` en push een tag `vX.Y.Z` met hetzelfde nummer. De workflow [`release.yml`](.github/workflows/release.yml) controleert dat tag en versie gelijk zijn, bouwt de controller en de mock, en publiceert `factory.bin`, `ota.bin` en `openchill.manifest.json` met die notes. Controllers zien de update binnen 6 uur. De stappen en de richtlijnen voor de notes staan in [`docs/releasing.md`](docs/releasing.md).

## Documentatie

- [RS485/Modbus](docs/chill-modbus-protocol.md): bus, registers en per register hoe het op een eigen Chill is gemeten; wat nog niet bevestigd is, staat erbij
- [Ontwerp](docs/design.md): architectuur en samenwerking met OpenQuatt
- [Koppelprotocol](include/oq_chill_link_logic.h): frames, authenticatie en fail-safe (kopie uit OpenQuatt)

## Licentie

GPL-3.0, gelijk aan OpenQuatt. Zie [`LICENSE`](LICENSE).

Gebouwd met [ESPHome](https://esphome.io/).
