# Firmware en Wi-Fi

De controller moet op hetzelfde netwerk zitten als OpenQuatt. Staat OpenChill er al op, dan stel je alleen Wi-Fi in. Anders installeer je eerst de firmware.

## Wi-Fi instellen

Kies een van deze routes. De controller bewaart het Wi-Fi in zijn eigen geheugen, en het blijft bij elke firmware-update staan.

### Via Bluetooth

De snelste route, zonder kabel. De controller is via Bluetooth te vinden zolang hij geen Wi-Fi heeft, of zijn netwerk niet kan bereiken.

1. Zet de stroom op de Chill.
2. Open de [installatiehulp](install/index.html) in Chrome of Edge, op een computer of Android-telefoon in de buurt van de Chill. Op een iPhone of iPad werkt Bluetooth in de browser niet.
3. Kies **Wi-Fi via Bluetooth**, klik op **Verbinden via Bluetooth** en kies **OpenChill** in de lijst.
4. Vul je Wi-Fi-netwerk in.

Staat OpenChill niet in de lijst, dan ondersteunt de firmware op je controller nog geen Bluetooth. Gebruik dan USB of het instelnetwerk.

### Via USB

1. Sluit de controller met USB aan op een computer met Chrome of Edge.
2. Open de [installatiehulp](install/index.html) en kies **Wi-Fi via USB**.
3. Klik op **Configureer Wi-Fi**, kies de USB-poort en vul je netwerk in.

### Via het instelnetwerk

Weet de controller nog geen Wi-Fi, dan maakt hij een eigen netwerk: `chill-controller setup`.

1. Verbind met je telefoon of laptop met `chill-controller setup`.
2. Er opent een instelvenster. Gebeurt dat niet, open dan `http://192.168.4.1`.
3. Kies je Wi-Fi-netwerk en vul het wachtwoord in.

## Firmware installeren

Gebruik dit voor een nieuwe controller, of om OpenChill opnieuw te installeren.

1. Sluit de controller met USB aan op een computer met Chrome of Edge.
2. Open de [installatiehulp](install/index.html) en kies **Installeer firmware**.
3. Klik op **Installeer OpenChill** en kies de USB-poort. Na het installeren vraagt de installatiehulp om je Wi-Fi-netwerk.

Liever met de hand? Download `openchill-vX.Y.Z.factory.bin` uit de [nieuwste release](https://github.com/OpenQuatt/OpenChill/releases/latest) en flash hem met [ESP Web Tools](https://web.esphome.io/).

> [!TIP]
> Daarna werkt de controller zichzelf bij vanaf GitHub. Opnieuw flashen via USB is alleen nodig om te herstellen. Zie [Firmware-updates](updates.md).

## De controller terugvinden

Elke controller krijgt een eigen naam: `chill-controller-` plus de laatste 6 tekens van zijn MAC-adres, bijvoorbeeld `chill-controller-a1b2c3`. Zo houd je meerdere Chills uit elkaar.

- Open de webpagina op `http://chill-controller-a1b2c3.local`, met de naam van jouw controller. Werkt dat niet, zoek dan het IP-adres op in je router.
- In OpenQuatt heet de controller `Chill a1b2c3`, met hetzelfde achtervoegsel.
- Home Assistant vindt de controller vanzelf als ESPHome-apparaat. Zie [Home Assistant](home-assistant.md).

## Wanneer is deze stap klaar?

- De webpagina van de controller is bereikbaar.
- Bovenaan staat de **koppelcode** voor OpenQuatt.
- Water in, ruimtetemperatuur en luchtvochtigheid tonen aannemelijke waarden.

Ga dan verder met [Koppelen met OpenQuatt](koppelen.md).
