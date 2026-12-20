# OpenChill [![Release](https://img.shields.io/github/v/release/OpenQuatt/OpenChill?label=release&color=007ec6)](https://github.com/OpenQuatt/OpenChill/releases/latest) [![License: GPL v3](https://img.shields.io/badge/license-GPLv3-007ec6)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/openchill-logo-compact-dark.svg" />
  <img src="docs/assets/brand/openchill-logo-compact-light.svg" alt="OpenChill" width="420" />
</picture>

OpenChill is open-source ESPHome-firmware voor de **Quatt Chill**. Een kleine controller in de Chill geeft je lokaal inzicht en lokale bediening, en laat de Chill samenwerken met je warmtepomp onder [OpenQuatt](https://openquatt.github.io/OpenQuatt/).

> [!IMPORTANT]
> OpenChill is een **open-sourceproject op best-effortbasis** in een **vroege fase**. Ontwikkeling, documentatie en ondersteuning komen uit de community, naar beschikbare tijd. Er is geen gegarandeerde responstijd of individuele ondersteuning. Een update van de fabrikant kan het protocol breken.

> [!WARNING]
> De Quatt Chill bevat een compressor met **R290 (propaan)**. Haal altijd eerst de stroom eraf voordat je iets aansluit. Het control board van de Chill heeft eigen beveiligingen en blijft de baas; forceer niets.
>
> Gebruik van OpenChill kan gevolgen hebben voor de commerciële garantie van Quatt. Raadpleeg de [actuele Quatt-voorwaarden](https://www.quatt.io/algemene-voorwaarden); je wettelijke rechten staan daar los van.

## Kies je route

| Jouw situatie | Begin hier | Wat je gaat doen |
|---|---|---|
| Je hebt een OpenChill-printplaat | [Printplaat inbouwen](docs/printplaat.md) | De printplaat in de Chill plaatsen, Wi-Fi instellen en koppelen met OpenQuatt. |
| De controller draait al | [Koppelen met OpenQuatt](docs/koppelen.md) | De Chill koppelen en in bedrijf stellen. |
| Firmware installeren of herstellen | [Installatiehulp](https://openquatt.github.io/OpenChill/install/) | OpenChill via USB op de controller zetten, of alleen Wi-Fi instellen. |
| Er is een melding of storing | [Storingen en meldingen](docs/storingen.md) | Zien wat er aan de hand is en wat je kunt doen. |

## Wat is OpenChill?

De Quatt Chill is een binnenunit die één ruimte koelt of verwarmt, op dezelfde cv-waterkring als je warmtepomp. OpenChill vervangt de besturing door een eigen controller. Daarmee:

- bedien je de Chill lokaal: aan en uit, koelen of verwarmen, de doeltemperatuur, de ventilatorstand en de pompsnelheid;
- zie je wat hij doet: watertemperaturen, ruimtetemperatuur en luchtvochtigheid, compressor, ventilator, pomp, waterbak, en waarom hij het laatst stopte;
- laat OpenQuatt de Chill samenwerken met je warmtepomp. OpenQuatt bewaakt de watergrenzen, laat de warmtepomp meekoelen of de kring warm houden, en houdt de Chill uit als het huis het tegenovergestelde vraagt;
- werkt de controller zichzelf bij vanaf GitHub, en alleen als de Chill stilstaat;
- kun je alles ook in Home Assistant zien en bedienen.

De zware regeling blijft op het control board van de Chill: compressor, expansieventiel, ventilator, beveiligingen en wachttijden. OpenChill stuurt alleen setpoints en leest de rest.

## Wat heb je nodig?

- Een Quatt Chill op dezelfde cv-kring als je warmtepomp.
- De OpenChill-printplaat. Die is nog in ontwikkeling; tot hij er is, kan een [Heatpump Controller Q-edition](docs/printplaat.md#nog-geen-printplaat-tijdelijk-een-q-edition) tijdelijk dienen.
- [OpenQuatt](https://openquatt.github.io/OpenQuatt/) vanaf v0.63.0 op je warmtepomp, om de Chill mee te laten draaien. Zonder OpenQuatt kan het ook, via [Home Assistant](docs/home-assistant.md).

## Hoe het in elkaar zit

```
OpenQuatt (warmtepomp) ──Wi-Fi──► OpenChill-controller ──RS485──► control board van de Chill
```

OpenQuatt beslist over de modus en bewaakt de gedeelde waterkring: nooit tegelijk warmtepomp-verwarmen en Chill-koelen, of andersom. De controller voert uit en bewaakt lokaal. Valt OpenQuatt weg, dan zet hij de Chill uit. Zie [Ontwerp](docs/design.md) en [Veiligheid en vorstbewaking](docs/veiligheid.md).

## Wanneer is de installatie klaar?

- De webpagina van de controller is bereikbaar en toont aannemelijke meetwaarden.
- OpenQuatt toont de Chill als **Verbonden**.
- De inbedrijfstelling in OpenQuatt is afgerond, met een geslaagde doorstroomtest.

## Documentatie

De handleiding staat op [openquatt.github.io/OpenChill](https://openquatt.github.io/OpenChill/). Voor wie verder wil:

- [RS485 en Modbus](docs/chill-modbus-protocol.md): bus, registers en per register hoe het op een eigen Chill is gemeten;
- [Zelf bouwen](docs/zelf-bouwen.md): een eigen board, de mock, status-leds en eigen builds;
- [Releases maken](docs/releasing.md).

> [!NOTE]
> **Niet gelieerd aan Quatt.** OpenChill is een onafhankelijk project. "Quatt" en "Quatt Chill" zijn merken van hun eigenaar en worden hier alleen gebruikt om compatibiliteit te beschrijven.

## Licentie

GPL-3.0, gelijk aan OpenQuatt. Zie [`LICENSE`](LICENSE). Gebouwd met [ESPHome](https://esphome.io/).
