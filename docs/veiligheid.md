# Veiligheid en vorstbewaking

Het control board van de Chill blijft de baas. Het regelt de compressor, het expansieventiel, de ventilator en zijn eigen beveiligingen. OpenChill stuurt alleen setpoints en houdt de Chill uit als er iets niet klopt.

## Fail-safe

- **Gekoppeld met OpenQuatt:** zwijgt OpenQuatt langer dan 30 seconden, dan zet de controller de Chill uit.
- **Zonder OpenQuatt:** is Home Assistant langer dan 150 seconden weg, dan zet de controller de Chill uit. De tijd stel je in met de substitution `watchdog_timeout`.
- **Na een herstart** staat de Chill eerst uit, en staat de handmatige modus van het board terug op normaal. Er loopt dan ook geen doorstroomtest meer.

## Vorstbewaking

Bij verwarmen verdampt het koudemiddel aan de waterkant. Wordt die kant te koud, dan stopt het board de compressor met een vorstbeveiliging. Gebeurt dat herhaaldelijk kort na elkaar, dan vergrendelt het board zichzelf, en dan helpt alleen een herstart. De vorstbewaking van OpenChill voorkomt dat.

- Na een vorstbeveiliging houdt de controller de Chill uit tot de compressor 3 minuten heeft stilgestaan en de waterkant (T7) weer minstens 7 °C is. Daarna beslist het board zelf wanneer de compressor weer start.
- De controller wacht niet tot het board zijn vorstmelding laat vallen. Op een eigen Chill hield het board die melding ruim 25 minuten vast, terwijl de waterkant al 24 °C was.
- Omdat de melding kan blijven staan, telt de controller het ook als vorstbeveiliging als het board een run stopt die met de melding al aan begon, terwijl de waterkant koud is (T7 onder 7 °C of onbekend). Stops die OpenQuatt zelf vraagt, tellen niet mee.
- Na twee keer blijft de Chill uit tot 30 minuten na de eerste keer.
- Meldt het board toch een vergrendelde beveiliging, dan blijft de Chill uit zolang die staat.

Met **Vorstbewaking resetten** op de webpagina zet je de bewaking terug, als je de oorzaak hebt opgelost. Een vorstmelding die het board dan nog vasthoudt, telt niet opnieuw.

## Wat OpenChill schrijft

OpenChill schrijft alleen:

- aan/uit en de modus;
- de doeltemperaturen voor koelen en verwarmen;
- de ventilatorstand en de pompsnelheid;
- voor de doorstroomtest en het ontluchten: de handmatige modus van het board, met alleen de klep aan de waterkant en de pomp. De compressor blijft dan uit.

Het blijft af van het geheugen van het board waarin de fabrieksinstellingen staan.

## Gedeelde waterkring

De Chill en de warmtepomp delen het cv-water. Ze mogen elkaar niet tegenwerken: een Chill die koelt terwijl de warmtepomp verwarmt, verspilt energie. OpenQuatt bewaakt dat. Zonder OpenQuatt moet je dat zelf doen.
