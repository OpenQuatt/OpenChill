# Quatt Chill — RS485 / Modbus (gemeten)

> Deze naslag beschrijft wat op een eigen Quatt Chill is gemeten. Bij elk register staat hoe het
> is bevestigd, en wat nog niet bevestigd is, staat als zodanig gemarkeerd. Adressen en gedrag kunnen per
> hardware- of firmwarerevisie verschillen. Dit is een interoperabiliteitsnaslag, geen officiële
> specificatie.

## Bus

| Parameter | Waarde | Hoe vastgesteld |
|---|---|---|
| Fysiek | RS485 (A/B + G), 12V op de connector | connector `B / A / G / 12V`; de 12V levert het board |
| Baud | **115200** | gemeten op de lijn; alleen op 115200 geldige antwoorden |
| Framing | **8E1** (8 data, even pariteit, 1 stop) | met andere pariteit geen geldige CRC |
| Protocol | Modbus RTU | geldige RTU-CRC16 op elk frame |
| Slave-ID control board | **2** | het board antwoordt alleen op adres 2 |
| Functiecodes | FC3 (read holding), FC6 (write single), FC16 (write multiple) | door het board beantwoord |

De adressen hieronder zijn de adressen zoals ze in het Modbus-verzoek staan (on-the-wire).

## Leesregisters (FC3)

| Adres | Betekenis | Codering | Hoe bevestigd |
|---|---|---|---|
| 1199 | Running mode | 0 standby, 2 verwarmen | 0 in standby; 2 na het schrijven van verwarmen. Koelen nog niet gezien |
| 1201 | Actieve ventilatorstand | 0 = normaal | 0 bij stand normaal; andere waarden nog niet bevestigd |
| 1202 | Zuiggastemperatuur | int16 /100 °C | ~19 °C in rust, 19–23 °C tijdens verwarmen |
| 1203 | Persgastemperatuur | int16 /100 °C | klom van 25 naar 40–52 °C terwijl de compressor liep |
| 1204 | Ruimtetemperatuur (aangezogen lucht) | int16 /100 °C | volgt de kamertemperatuur; steeg van 15,5 naar 17 °C tijdens verwarmen |
| 1205 | Water in | int16 /100 °C | volgt het water in de kring |
| 1206 | Water uit | int16 /100 °C | volgt het water in de kring; ~6 K onder water in tijdens verwarmen |
| 1207 | Luchtspiraal | int16 /100 °C | ~15 °C in rust; 35–40 °C tijdens verwarmen (lager bij een hogere ventilatorstand) |
| 1208 | Waterzijde, vloeistofkant (T7) | int16 /100 °C | zakt bij de start van verwarmen (8,8 °C gezien) en stijgt daarna mee met het water |
| 1209 | Verzadigingstemperatuur | int16 /100 °C | 17,0 °C bij 6,7 bar en 12,5 °C bij 5,9 bar, steeds onder de zuiggastemperatuur |
| 1212 | Relatieve luchtvochtigheid | uint16 % | 41–46 % in een kamer van 16–19 °C; daalde bij opwarmen |
| 1213 | Waterbak halfvol | bool | uit bij een lege bak; "aan" nog te bevestigen |
| 1214 | Waterbak vol | bool | uit bij een lege bak; "aan" nog te bevestigen |
| 1215 | Zuigdruk | uint16 /10 bar | 5,5–8 bar in rust; zakt bij de start (2,0–4,4 bar) en herstelt daarna |
| 1217 | Waterbak aanwezig | bool | aan met de bak geplaatst |
| 1218 | Flowschakelaar | bool | uit in standby; aan zodra er genoeg water door de Chill stroomt |
| 1220 | Storingen | bitfield | 0 bij een gezonde unit |
| 1221 | Beveiligingen | bitfield | 0 bij een gezonde unit; bit 11 gezien toen het board de compressor stopte voor vorst aan de waterkant (na ~6,5 min verwarmen met een koude kamer en koud water). Bit 12 (vergrendelde beveiliging) nog niet gezien |
| 1223 | Beveiligingen 2 | bitfield | 0 bij een gezonde unit; bit 6 gezien toen de flow uitbleef (pomp op 5 %) |
| 1224 | Compressor aan | bool | aan tijdens bedrijf |
| 1225 | Vierwegklep omgekeerd | bool | aan in verwarmen |
| 1226 | Magneetklep (waterkant) | bool | aan tijdens bedrijf; met alleen deze klep open stroomt kringwater door de Chill |
| 1227 | Ventilator, doeltoerental | uint16 rpm | 0 zolang het board de ventilator nog tegenhoudt; 500 bij laag (in de compressorpauze), 800 bij normaal, 1100 bij hoog |
| 1228 | Ventilator, toerental | uint16 rpm | 0 in standby; volgt 1227 |
| 1229 | Expansieventiel (EEV) | uint16 stappen (500 = volledig open) | ~200 in rust; 400–480 tijdens bedrijf. OpenChill meldt stappen / 5 als procent |
| 1230 | Pomp, stuursignaal | uint16 | ~500 met de pomp op 50 %, ~897 in rust |
| 1231 | Pomp, toerental | uint16 rpm | ~3770 / ~4910 / ~6000 rpm bij 5 / 50 / 100 % |
| 1233 | Bedrijfsstatus | uint16 | gezien: 0 in de handmatige modus, 2 ingeschakeld en wachtend op de start, 4 verwarmt, 7 gestopt zonder flow, 8 uit. OpenChill behandelt andere waarden niet apart; status 9 telt voor de zekerheid als storing (niet gezien) |
| 1234 | Storingen 2 | bitfield | 0 bij een gezonde unit |

## Schrijfregisters (FC6 / FC16)

| Adres | Betekenis | Bereik | Hoe bevestigd |
|---|---|---|---|
| 999 | Aan/uit | 0 / 1 | 1: de unit start; 0: hij stopt |
| 1000 | Modus | 0 standby, 1 koelen, 2 verwarmen | 2: de vierwegklep keert om en de unit verwarmt. Koelen nog niet getest |
| 1002 | Ventilatorstand | 0 normaal, 1 laag, 2 hoog | ventilator op ~800 / ~500 / ~1100 rpm |
| 1003 | Koeldoeltemperatuur | 16–31 °C | het board neemt de waarde over |
| 1004 | Verwarmdoeltemperatuur | 16–31 °C | 30 °C gaf een verwarmvraag |
| 1011 | Pompsnelheid | code, zie [Pompsnelheid](#pompsnelheid) | de pomp draait alleen als de unit actief is; na opstart staat er 0 (volle snelheid) |
| 1999 | Bedrijfsmodus | 0 normaal, 3 handmatig | 3: de onderdelen zijn met 2000–2003 los te sturen |
| 2000 | Handmatige relais (in modus 3) | 4 = alleen de magneetklep | 4: magneetklep open, compressor bleef uit. Andere waarden gebruikt OpenChill niet |
| 2002 | Handmatig ventilatortoerental (in modus 3) | rpm | 500: ventilator naar ~490 rpm |
| 2003 | Handmatige pompsnelheid (in modus 3) | code, zie [Pompsnelheid](#pompsnelheid) | 470: pomp ~4910 rpm, ook met de unit uit |

## Pompsnelheid

Gemeten met de unit aan (1011) en in de handmatige modus (2003):

| Code | Pomp | OpenChill-instelling |
|---|---|---|
| 0 | ~6000 rpm (volle snelheid) | 100 % |
| 470 | ~4910 rpm | 50 % |
| 803 | ~3770 rpm | 5 % (minimum) |
| 975 | uit | — |

OpenChill rekent de instelling lineair om tussen deze punten. Met alleen de Chill-pomp op 5 % bleef de
flowschakelaar open en stopte de unit (status 7, beveiligingen 2 bit 6); op 50 % liep hij 13 minuten
stabiel in verwarmen (T7 van 9 naar 16,8 °C).

## Gedrag (waargenomen)

- **Ventilator in verwarmen:** het board houdt de ventilator na de start ~130 s tegen (doeltoerental 0).
  De ventilator zelf werkt direct (handmatige test in modus 3).
- **Minimale compressortijd ~180 s:** een uit-commando volgt pas daarna; de compressor loopt door.
- **Na een stop of herstart** wacht de compressor ~3 minuten (status 2) voordat hij weer start.
- **Pomp-naloop** ~20–30 s na het stoppen.
- **Opstarten:** water uit zakt kort bij de start en kruipt daarna weer omhoog.
- **In standby** negeert het board de pompsnelheid (de pomp draait alleen als de unit actief is).
- **Ventilatorstand:** met hoog (~1100 rpm) in plaats van normaal (~800 rpm) zakte de luchtspiraal van
  39,6 naar ~35 °C en warmde de kamer duidelijk sneller op.

## Handmatige modus: doorstroomtest en ontluchten

- **Doorstroomtest** (unit uit): 1999 = 3, 2000 = 4, 2003 = 470. Binnen ~5 s magneetklep open en pomp
  ~4910 rpm; flowschakelaar dicht na ~10 s en bleef dicht; water in/uit liep op van 22,7/21,3 naar
  24,0/23,5 °C (kringwater stroomt door de Chill, dus de magneetklep zit aan de waterkant). Status 0
  tijdens de handmatige modus, 8 erna. Terug met 2000 = 0 en 1999 = 0: klep dicht, pomp uit, geen
  storingen of beveiligingen.
- **Ontluchten:** 1999 = 3, 2003 = 975 (pomp uit), 2000 = 0 en daarna 4, terwijl OpenQuatt zijn eigen
  ontluchtprogramma draaide (pulsen ~880 L/h, daarna ~390 L/h). Klep dicht: water in/uit van de Chill
  bleven staan. Klep open: water uit zakte van 21,2 naar 18,5 °C (stilstaand water eruit) en steeg
  daarna naar 23,7 °C; de pomp van OpenQuatt duwt dus water door de Chill met de Chill-pomp uit. De
  flowschakelaar bleef open (te weinig stroming voor de schakelaar).

## Gevolgen voor een eigen regelaar

- De **zware regeling** (compressor, expansieventiel, ventilator, beveiligingen, de tijden hierboven)
  zit op het control board. Een externe controller stuurt alleen aan/uit, modus, doeltemperatuur,
  ventilatorstand en pomp, leest de rest, en respecteert de tijden van het board (niet te snel schakelen).
- Behandel communicatieverlies als **fail-safe**: bij twijfel aan/uit = 0.
- Veilige grenzen (watertemperaturen en dergelijke) bepaalt de master- of regellaag zelf, vanuit de
  eigen installatie.
