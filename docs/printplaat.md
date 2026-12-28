# OpenChill-printplaat inbouwen

De OpenChill-printplaat komt in de Chill en praat over RS485 met het control board. Hij krijgt zijn stroom van de Chill zelf, dus er gaat geen losse voeding of kabel naar buiten.

> [!NOTE]
> Foto's en de precieze stappen volgen nog op deze pagina.

> [!WARNING]
> De Chill bevat een compressor met **R290 (propaan)**. Haal altijd eerst de stroom eraf, met de stekker of de werkschakelaar. Twijfel je over de aansluitingen, stop dan en laat het een vakbekwaam installateur doen.

## Wat je nodig hebt

- een [OpenChill-printplaat](https://electropaultje.nl/product/heatpump-controller-c-edition/);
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

## Lampjes en knop

| Lampje | Wat het betekent |
|---|---|
| **Wi-Fi** | knippert blauw: nog geen Wi-Fi ingesteld. Wit: verbonden, alleen zolang de Chill aan staat |
| **Storing** | oranje: een storing die vanzelf overgaat, zoals wachten na een vorstbeveiliging of een tijdelijke beveiliging van het board. Rood: de Chill heeft hulp nodig, bijvoorbeeld omdat het board niet antwoordt of een storing meldt. Uit: geen storing |
| **Waterbak** | pulseert blauw: de waterbak ontbreekt. Rood: de waterbak is vol |
| **Knop** | pulseert van wit naar rood bij verwarmen en van wit naar blauw bij koelen. Pulseert blauw: de [doorstroomtest](doorstroomtest.md) loopt. Wit: de Chill staat aan maar verwarmt of koelt niet. Uit: de Chill staat uit |

De knop is de aan/uit-knop. Met OpenQuatt zet hij de stand van de Chill in OpenQuatt om: staat de Chill aan, dan gaat hij uit; staat hij uit, dan gaat hij naar verwarmen of koelen: wat je dit seizoen het laatst koos, en anders wat bij het seizoen past. Laat het huis die keuze op dat moment niet toe, bijvoorbeeld verwarmen terwijl OpenQuatt koelt, dan kiest hij de andere. Automatisch kiest de knop nooit, want daarin kan de Chill lang stilstaan. De knop en OpenQuatt bedienen zo dezelfde instelling, dus wat je het laatst doet, telt. Dat werkt met een OpenQuatt-versie die de knop kent. Zonder OpenQuatt zet de knop de Chill zelf aan of uit, met de laatste instellingen van het board.

Een druk laat meteen horen en zien wat hij doet: bij aan speelt het opstartgeluid en gaan de lampjes aan, bij uit klinkt een korte toon en gaan ze uit. De Chill zelf volgt een paar seconden later, zodra OpenQuatt hem laat verwarmen of koelen. Staat het opstartgeluid uit, dan blijft de knop stil. Met OpenQuatt heeft dat een OpenQuatt-versie nodig die meestuurt of de Chill aan of uit staat; met een oudere versie volgen de lampjes de Chill zelf. Staat de Chill in OpenQuatt niet ingeschakeld, of is hij nog niet in bedrijf gesteld, dan doet de knop niets en blijft hij stil.
