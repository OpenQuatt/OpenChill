# Storingen en meldingen

Heeft de Chill een probleem, dan staat op zijn kaart in OpenQuatt wat er aan de hand is, sinds wanneer en wat je kunt doen. Deze pagina zet dezelfde meldingen op een rij, met wat erachter zit.

## Meldingen in OpenQuatt

| Melding | Wat je kunt doen |
|---|---|
| **Geen contact met de Chill-controller** | Controleer of de Chill en de controller stroom hebben en of de controller op je Wi-Fi zit. |
| **De koppeling klopt niet meer** | Koppel de Chill opnieuw onder **Instellingen → Chill**, met de koppelcode van de controllerpagina. Dat gebeurt bijvoorbeeld als de controller opnieuw is geïnstalleerd. |
| **De controller krijgt geen antwoord van de Chill** | Controleer de kabel tussen controller en Chill (`B / A / G / 12V`) en haal 30 seconden de stroom van de Chill. |
| **De Chill meldt een storing** | Kijk op de controllerpagina bij **Laatste stop** wat het board meldt en haal 30 seconden de stroom van de Chill. Komt de storing terug, doe dan de [doorstroomtest](doorstroomtest.md) en controleer de waterbak. |
| **De Chill heeft zichzelf vergrendeld** | Na herhaalde vorstbeveiliging. Zet eerst de pompsnelheid hoger en controleer of de inlaat op de aanvoer zit. Haal daarna 30 seconden de stroom van de Chill. Alleen dat haalt het board van het slot. |
| **Vorstbeveiliging bij verwarmen** | Niets. De Chill start vanzelf weer zodra hij 3 minuten heeft stilgestaan en de waterkant warm is. Duurt het langer dan 15 minuten, controleer dan de flow. Haal de stroom er dan niet af. |
| **Herhaalde vorstbeveiliging** | De Chill blijft uit tot 30 minuten na de eerste keer. De melding noemt het tijdstip. Zet de pompsnelheid hoger en controleer of de inlaat op de aanvoer zit. |
| **De Chill wacht op een beveiliging** | Dit is geen storing. De Chill staat aan, maar het board start nog niet, vaak door te weinig flow. Duurt het langer dan 15 minuten, doe dan de doorstroomtest en zet de pompsnelheid hoger. Helpt dat niet, haal dan 30 seconden de stroom van de Chill. |

De reden komt van de controller, vanaf OpenChill 0.4.8. Een oudere controller meldt alleen dat er een storing is. Werk hem bij; zie [Firmware-updates](updates.md).

## Vorstbeveiliging

Bij verwarmen haalt de Chill warmte uit het cv-water. Zijn warmtewisselaar aan de waterkant wordt dan koud. Wordt die te koud, dan stopt het board de compressor. De controller houdt de Chill daarna uit tot hij 3 minuten heeft stilgestaan en de waterkant weer minstens 7 °C is.

Duurt het lang, dan warmt de waterkant niet op. Meestal stroomt er dan te weinig water door de Chill. Haal de stroom er in dat geval niet af: dan vergeet de controller de wachttijd en start de Chill meteen weer met een koude waterkant.

Wat helpt tegen vorstbeveiliging:

- een hogere pompsnelheid, bijvoorbeeld 25 %;
- de inlaat op de aanvoer, zie [Koppelen met OpenQuatt](koppelen.md#in-bedrijf-stellen);
- warmer cv-water: OpenQuatt laat de warmtepomp de kring warm houden zolang een Chill verwarmt.

Meer over hoe de vorstbewaking werkt, staat bij [Veiligheid en vorstbewaking](veiligheid.md#vorstbewaking).

## Waterbak

Bij koelen vangt de Chill condenswater op in zijn waterbak.

| Waterbak | Wat er gebeurt |
|---|---|
| **halfvol** | niets, de Chill werkt door. Leeg hem binnenkort |
| **vol** | de Chill stopt. Leeg de bak en zet hem terug |
| **ontbreekt** | de Chill stopt. Zet de bak terug |

## Zonder melding

### OpenQuatt vindt de controller niet

- Controleer of de controller en OpenQuatt op hetzelfde netwerk zitten. Een gastnetwerk of een apart VLAN werkt meestal niet.
- OpenQuatt en de controller praten via UDP-poort 18530. Blokkeert je router verkeer tussen apparaten, zet dat dan uit voor deze twee.
- Open de webpagina van de controller. Is die niet bereikbaar, stel dan opnieuw Wi-Fi in. Zie [Firmware en Wi-Fi](installeren.md).

### De webpagina toont meetwaarden als *onbekend*

De controller krijgt dan geen antwoord van de Chill. Controleer de aansluiting op `B / A / G / 12V`, met `A` op `A` en `B` op `B`. Zie [OpenChill-printplaat inbouwen](printplaat.md#aansluiten).

### Hulp vragen

Kom je er niet uit, vraag het dan in het [OpenQuatt-Discordkanaal](https://discord.com/channels/1176602554885492786/1464174190788874427). Een reproduceerbare fout meld je als [GitHub-issue](https://github.com/OpenQuatt/OpenChill/issues). Zet de tekst van **Laatste stop** en **Beveiliging** erbij.
