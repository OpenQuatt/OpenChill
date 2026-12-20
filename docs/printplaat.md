# OpenChill-printplaat inbouwen

De OpenChill-printplaat komt in de Chill en praat over RS485 met het control board. Hij krijgt zijn stroom van de Chill zelf, dus er gaat geen losse voeding of kabel naar buiten.

> [!NOTE]
> De printplaat is nog in ontwikkeling. Deze pagina krijgt foto's en de precieze stappen zodra hij klaar is. Tot die tijd kun je een [Heatpump Controller Q-edition](#nog-geen-printplaat-tijdelijk-een-q-edition) gebruiken.

> [!WARNING]
> De Chill bevat een compressor met **R290 (propaan)**. Haal altijd eerst de stroom eraf, met de stekker of de werkschakelaar. Twijfel je over de aansluitingen, stop dan en laat het een vakbekwaam installateur doen.

## Wat je nodig hebt

- een OpenChill-printplaat;
- een laptop of computer met Chrome of Edge en een USB-kabel, als je de firmware zelf wilt installeren of Wi-Fi via USB wilt instellen;
- de naam en het wachtwoord van het Wi-Fi-netwerk waar OpenQuatt op zit.

## De hoofdroute

1. Maak de Chill spanningsloos.
2. Plaats de printplaat en sluit hem aan op de user-interface-poort van het control board: `B`, `A`, `G` en `12V`.
3. Zet de stroom weer op de Chill. De printplaat start vanzelf.
4. Stel Wi-Fi in. Zie [Firmware en Wi-Fi](installeren.md).
5. Koppel de Chill met OpenQuatt. Zie [Koppelen met OpenQuatt](koppelen.md).

Na een herstart staat de Chill eerst uit. Hij gaat pas aan als OpenQuatt of Home Assistant dat vraagt.

## Aansluiten

| Aansluiting | Wat het is |
|---|---|
| `B` en `A` | de RS485-bus naar het control board |
| `G` | massa |
| `12V` | voeding voor de printplaat, uit het control board |

> [!IMPORTANT]
> Let op de volgorde: `A` op `A` en `B` op `B`. Verwisseld werkt de bus niet, en dan meldt OpenQuatt dat de controller geen antwoord krijgt van de Chill.

## Controleren

Open de webpagina van de controller (zie [Firmware en Wi-Fi](installeren.md#de-controller-terugvinden)). Staan daar meetwaarden zoals water in en de ruimtetemperatuur, dan praat de printplaat met de Chill. Staan ze op *onbekend*, controleer dan de aansluiting. Zie ook [Storingen en meldingen](storingen.md).

## Nog geen printplaat? Tijdelijk een Q-edition

Tot de printplaat er is, kun je een [Heatpump Controller Q-edition](https://electropaultje.nl/product/heatpump-controller-q-edition/) (HCQ) gebruiken. Dit is een tijdelijke route.

- Sluit poort **MODBUS1** van de HCQ aan op de user-interface-poort van het control board: `B / A / G / 12V`.
- De kant-en-klare releases van OpenChill passen op de HCQ (ESP32-S3), met de standaardpinnen.
- Op de HCQ brandt de rode led zodra de firmware draait en de oranje led zolang de Chill aan staat.
