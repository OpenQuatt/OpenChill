# Koppelen met OpenQuatt

Gekoppeld stuurt OpenQuatt de Chill aan en zorgt dat hij je warmtepomp niet tegenwerkt. Dat kan vanaf OpenQuatt v0.63.0.

Wat OpenQuatt met de Chill doet, zoals de watergrenzen en de hulp van de warmtepomp, staat in de [Chill-handleiding van OpenQuatt](https://openquatt.github.io/OpenQuatt/chill.html). Deze pagina beschrijft de kant van de controller.

## Koppelen

1. Zorg dat de controller op hetzelfde netwerk zit als OpenQuatt.
2. Open in OpenQuatt **Instellingen → Chill** en zet **Chill-ondersteuning** aan.
3. Onder **Chill toevoegen** verschijnt binnen enkele seconden de controller, als `Chill a1b2c3`. Klik op **Koppelen**.
4. Geef de Chill een naam, bijvoorbeeld de ruimte waar hij staat.
5. Vul de **koppelcode** in. Die staat bovenaan de webpagina van de controller, bij *Koppelcode (OpenQuatt)*. Hoofdletters, spaties en streepjes maken niet uit.
6. Klik op **Koppel**. Binnen enkele seconden staat er **Verbonden**.

De controller maakt de koppelcode één keer aan en bewaart hem. Bij een firmware-update blijft hij gelijk. Installeer je OpenChill opnieuw via USB met wissen, dan krijgt de controller een nieuwe code en koppel je opnieuw.

## In bedrijf stellen

Na het koppelen vraagt OpenQuatt of de Chill al aangesloten en werkend is, of nieuw.

| Situatie | Wat er gebeurt | Duur |
|---|---|---|
| **Al aangesloten en werkend** | een korte controle en een [doorstroomtest](doorstroomtest.md) | ongeveer 2 minuten |
| **Nieuw of opnieuw aangesloten** | eerst [ontluchten](doorstroomtest.md#ontluchten), daarna de doorstroomtest | 10 tot 15 minuten |

Pas daarna zet OpenQuatt de Chill in.

> [!IMPORTANT]
> De **inlaat** van de Chill hoort op de **aanvoer**, de **uitlaat** op de **retour**. Zit hij omgekeerd, dan duwt zijn pomp tegen de warmtepomp in en krijgen je radiatoren kouder water. OpenQuatt herkent dat en meldt **Aansluiting omgedraaid?**.

## Wat de controller doorgeeft

Gekoppeld stuurt OpenQuatt elke 2 seconden de modus, de doeltemperatuur en de ventilatorstand. De controller geeft terug:

- of de Chill draait, of er water doorheen stroomt, en of er een storing is;
- de meetwaarden voor de Chill-pagina van OpenQuatt, zoals water in en uit, ruimtetemperatuur en luchtvochtigheid;
- de waterbak: in orde, halfvol, vol of ontbreekt;
- waarom de Chill uit staat of wacht, en sinds wanneer. Zie [Storingen en meldingen](storingen.md);
- de firmwareversie, en of er een update klaarstaat.

Zwijgt OpenQuatt langer dan 30 seconden, dan zet de controller de Chill uit. Zie [Veiligheid](veiligheid.md).

## Meer dan één Chill

OpenQuatt koppelt maximaal twee Chills. Elke controller heeft een eigen naam en een eigen koppelcode, dus je koppelt ze een voor een.

## Ontkoppelen

Klik in OpenQuatt bij de Chill op **Ontkoppelen**. OpenQuatt zet de Chill eerst uit en vergeet daarna de koppeling. Daarna bedien je de Chill via [Home Assistant](home-assistant.md).
