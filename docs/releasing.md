# Release maken

Een release is een tag `vX.Y.Z` op `main`. De workflow [`release.yml`](../.github/workflows/release.yml) bouwt dan de controller en de mock, publiceert de release met de notes uit `docs/releases/vX.Y.Z.md`, en zet `factory.bin`, `ota.bin` en de updatemanifesten erbij. Controllers op de printplaat lezen `openchill-printplaat.manifest.json` en zien de update binnen 6 uur. `openchill.manifest.json` blijft dat van v0.4.8, want oudere controllers zitten op een ander board met andere pinnen.

## Stappen

1. **Versie.** Zet het nieuwe nummer in `chill-controller.yaml` (`esphome.project.version`). De tag moet precies hetzelfde zijn, anders stopt de workflow.
2. **Release notes.** Schrijf `docs/releases/vX.Y.Z.md` (zie hieronder). De CI op `main` faalt als het bestand voor de huidige versie ontbreekt.
3. **Koppelprotocol.** Is `include/oq_chill_link_logic.h` veranderd, controleer dan dat hij gelijk is aan de versie in OpenQuatt, en noem in de notes welke OpenQuatt-versie of -PR de nieuwe velden toont.
4. **Commit op `main`** en wacht tot de CI groen is.
5. **Tag:** `git tag -a vX.Y.Z -m "OpenChill X.Y.Z"` en `git push origin vX.Y.Z`.
6. **Controleren:**
   - de workflow **Release** is geslaagd;
   - de release heeft vier `.bin`-bestanden (controller en mock, elk factory en OTA), `openchill-printplaat.manifest.json` en `openchill.manifest.json`;
   - `https://github.com/OpenQuatt/OpenChill/releases/latest/download/openchill-printplaat.manifest.json` noemt de nieuwe versie, en `openchill.manifest.json` op dezelfde plek nog 0.4.8;
   - de tekst van de release is die uit `docs/releases/vX.Y.Z.md`.

Notes later aanpassen: wijzig het bestand, commit het, en zet het op GitHub met `gh release edit vX.Y.Z --notes-file docs/releases/vX.Y.Z.md`.

## Release notes schrijven

Vergelijk met de vorige tag (`git log vVORIGE..HEAD` en de diff), niet alleen de commit-titels. Schrijf voor wie een Chill heeft, in eenvoudig Nederlands.

- **Opbouw:** een titel `# OpenChill vX.Y.Z`, één zin met de kern, een waarschuwing (`> [!IMPORTANT]`) alleen als de gebruiker iets moet doen of weten, dan 1 tot 4 korte thema's met een emoji-kop, en onderaan de changelog-link: `**Volledige changelog:** [vVORIGE → vX.Y.Z](https://github.com/OpenQuatt/OpenChill/compare/vVORIGE...vX.Y.Z)`.
- **Lengte:** ongeveer 150 tot 350 woorden. Een kleine patch mag korter.
- **Wat je noemt:**
  - wat de gebruiker merkt;
  - wat er verandert voor bestaande controllers. Let op: een nieuwe beginwaarde (`initial_value`) van een bewaarde instelling geldt ook voor controllers waarop niemand die instelling ooit heeft aangepast;
  - of er een OpenQuatt-versie nodig is;
  - waarom een wijziging nodig was, met de meting of het voorval als dat helpt.
- **Wat je niet noemt:** interne testdetails, reviewbevindingen en materiaal dat niet uit eigen metingen komt. Registers en bits alleen als ze al in [`chill-modbus-protocol.md`](chill-modbus-protocol.md) staan.
- Kijk naar de notes van de vorige release voor toon en opbouw.
