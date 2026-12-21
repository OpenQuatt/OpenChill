# De webpagina van de controller

Elke controller heeft een eigen webpagina, op `http://chill-controller-a1b2c3.local` of op zijn IP-adres. Daar staat de koppelcode, en zie je wat de Chill doet en waarom hij het laatst stopte.

De pagina opent op **Overzicht**. Via **Instellingen** kun je de schakelaar voor technische statistieken instellen. Deze staat standaard aan en bewaart je keuze. De standaardrelease verzendt voorlopig geen statistieken. Een eigen build kan verzending instellen zoals beschreven bij [Zelf bouwen](zelf-bouwen.md).

Als verzending is ingesteld, bevat het bericht een willekeurig installatie-ID, een bericht-ID, firmwareversie, tijdstip, uptime, hardwarerevisie met batch en serienummer, geheugengebruik, maximale firmwarelooptijd, chiptemperatuur, wifi-signaalsterkte en herstartreden. Ontbrekende sensorwaarden en een nog niet gesynchroniseerde klok worden `null`. Het installatie-ID blijft behouden bij een update of als je delen uitzet. Na verbinding volgt na ongeveer anderhalve minuut een bericht en daarna standaard ongeveer elk uur; bij een eigen build kan het interval afwijken. Uitzetten stopt nieuwe verzendingen; al ontvangen berichten worden niet automatisch verwijderd. De server ziet bij de verbinding technisch het bron-IP-adres.

De overige bediening en diagnose zijn bereikbaar via **Open standaardinterface** op het overzicht.

## Koppelen met OpenQuatt

Bovenaan staat alles wat je bij het koppelen nodig hebt.

| Onderdeel | Wat het is |
|---|---|
| **Koppelcode (OpenQuatt)** | de code die je in OpenQuatt invult, ook weergegeven als QR-code |
| **Controller-id** | het vaste id van deze controller |
| **OpenQuatt verbonden** | aan zolang OpenQuatt de Chill aanstuurt |

## Bediening

| Onderdeel | Wat je ermee doet |
|---|---|
| **Aan-uit**, **Chill mode**, **Cooling target**, **Heating target** | de Chill rechtstreeks bedienen, zonder OpenQuatt |
| **Ventilatorstand** | laag, normaal of hoog |
| **Ventilator laag als compressor stilstaat** | standaard aan: geen koude lucht tijdens de wachttijd van de compressor |
| **Pompsnelheid** | 5 tot 100 %, standaard 10 %. De controller bewaart de stand |
| **Uit met de knop** | aan zolang de Chill met de knop op de printplaat is uitgezet. Zet hem uit om de Chill weer vrij te geven. Zie [Lampjes en knop](printplaat.md#lampjes-en-knop) |

Is de Chill gekoppeld, dan bepaalt OpenQuatt de modus, de doeltemperatuur en de ventilatorstand. Wat je hier verandert, zet OpenQuatt binnen een paar seconden terug. De pompsnelheid stel je altijd hier in.

> [!NOTE]
> Zonder OpenQuatt bewaakt de controller de verbinding met Home Assistant. Is Home Assistant langer dan 150 seconden weg, dan zet hij de Chill uit. Alleen de webpagina is dus niet genoeg om hem aan te laten staan.

### Pompsnelheid

Zit de inlaat van de Chill op de aanvoer, dan duwen de pompen van de warmtepomp het meeste water door de Chill. Op een eigen Chill gaven 5, 10 en 25 % allemaal genoeg flow, met en zonder draaiende warmtepomppompen. Ook op 5 % draait de pomp nog ongeveer 3.760 rpm. De standaard van 10 % houdt wat marge.

- Lager is stiller, maar geeft minder flow.
- Bij verwarmen geeft minder flow een koudere waterkant, en dus eerder een vorstbeveiliging.
- Blijft de flowschakelaar open op een lage stand, controleer dan eerst of de Chill niet omgekeerd is aangesloten.

Het board laat de pomp alleen draaien als de Chill aan staat.

## Status

| Onderdeel | Wat het laat zien |
|---|---|
| **Beveiliging** | of de vorstbewaking de Chill uit houdt. Normaal staat er *geen* |
| **Laatste stop** | wanneer en waarom de compressor het laatst stopte, bijvoorbeeld *OpenQuatt stuurde uit* of *eigen regeling van het board* |
| **Waterbak** | in orde, halfvol, vol of ontbreekt |
| **Doorstroomtest** en **Ontluchten** | de stand van de test en van het ontluchten |

Bij **Laatste stop** staat *eigen regeling van het board* als de Chill zijn doel bereikte. Dat is normaal. Staat er *beveiliging van het board*, kijk dan bij [Storingen en meldingen](storingen.md).

## Knoppen

| Knop | Wat hij doet |
|---|---|
| **Doorstroomtest starten** | controleert of er water door de Chill stroomt. Zie [Doorstroomtest en ontluchten](doorstroomtest.md) |
| **Vorstbewaking resetten** | zet de vorstbewaking terug, als je de oorzaak hebt opgelost |
| **Op updates controleren**, **Firmware bijwerken** | zie [Firmware-updates](updates.md) |

## Diagnose

Onder diagnose staan alle meetwaarden van het board: watertemperaturen, de luchtspiraal, pers- en zuiggas, zuigdruk, ventilator- en pomptoerental, het expansieventiel, de kleppen en de storings- en beveiligingsregisters. Ook de uptime, het Wi-Fi-signaal en hoe vaak de verbinding met OpenQuatt wegviel staan daar.
