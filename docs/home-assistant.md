# Home Assistant

OpenChill is een gewoon ESPHome-apparaat. Home Assistant vindt de controller vanzelf, met alle meetwaarden en bediening van de webpagina.

## Toevoegen

1. Zet de controller op je netwerk. Zie [Firmware en Wi-Fi](installeren.md).
2. Home Assistant meldt een nieuw apparaat onder **Instellingen → Apparaten en diensten**. Klik op **Configureren**.
3. Het apparaat heet `chill-controller-a1b2c3`, met de naam van jouw controller.

## Naast OpenQuatt

Is de Chill gekoppeld met OpenQuatt, dan bepaalt OpenQuatt de modus, de doeltemperatuur en de ventilatorstand. Gebruik Home Assistant dan om mee te kijken. Wat je daar aan de bediening verandert, zet OpenQuatt binnen een paar seconden terug.

OpenQuatt zelf heeft ook Chill-entiteiten in Home Assistant. Die staan standaard uit. Je hebt ze niet nodig als je de controller al in Home Assistant hebt.

## Zonder OpenQuatt

Zonder OpenQuatt bedien je de Chill met **Aan-uit**, **Chill mode**, **Cooling target** en **Heating target**. Houd dan rekening met twee dingen:

- De controller bewaakt de verbinding met Home Assistant. Is die langer dan 150 seconden weg, dan zet hij de Chill uit.
- Er is geen bewaking van de gedeelde waterkring. Zorg zelf dat de Chill niet koelt terwijl de warmtepomp verwarmt, of andersom.
