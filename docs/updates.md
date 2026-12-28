# Firmware-updates

De controller kijkt elke 6 uur op GitHub of er een nieuwere versie van OpenChill is. Installeren doe je met één knop, en dat gebeurt pas als de Chill stilstaat.

## Bijwerken

Onder **Firmware** op de webpagina van de controller zie je de stand:

- **Actueel (x.y.z)**, of **Versie x.y.z beschikbaar**;
- **Firmware bijwerken** installeert de nieuwe versie zodra de Chill stilstaat: compressor uit, geen doorstroomtest en geen ontluchten. Draait hij nog, dan staat er *wacht tot de Chill stilstaat*;
- **Op updates controleren** kijkt meteen.

Na het installeren herstart de controller. De Chill gaat daarna vanzelf verder. Wi-Fi en de koppelcode blijven staan.

OpenQuatt toont bij de Chill **Update beschikbaar**, maar installeert zelf niets.

## Wat er veranderd is

De wijzigingen per versie staan bij de [releases op GitHub](https://github.com/OpenQuatt/OpenChill/releases).

## Herstellen

Start de controller niet meer goed na een update, installeer de firmware dan opnieuw via USB met de [installatiehulp](install/index.html). Kies daar **Installeer firmware**.

## Eigen builds

Updates vanaf GitHub zijn er voor de OpenChill-printplaat. Een controller op een ander board blijft op v0.4.8. Een eigen build voor een andere chip werk je zelf bij. Zie [Zelf bouwen](zelf-bouwen.md).
