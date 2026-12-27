# De printerconnector

Dit programma draait op een computer in de winkel. Het vraagt de winkel om bonnen en stuurt ze naar de printer. Het werkt op Windows en macOS en drukt nooit vanzelf een bon twee keer af.

De namen, adressen en stationcodes hieronder zijn voorbeelden.

## Wat je nodig hebt

| Wat                                                          | Waarvoor                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [Bun](https://bun.sh) en deze map `shop/`, met `bun install` | Het programma zelf                                                           |
| Een printer in het netwerk                                   | Zie de tabel hieronder. Een printer met alleen usb werkt niet                |
| Chrome of Edge, versie 111 of nieuwer                        | Alleen voor een printer met `ipp`. Een oudere versie tekent de bon niet goed |

| Adres van de printer                                | Soort                                                                         |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| `ipp://printer.example.test/ipp/print` of `ipps://` | Een printer die PDF aanneemt, op 80 mm of A4                                  |
| `tcp://printer.example.test:9100`                   | Een bonprinter met ESC/POS, 48 tekens breed. Met `--cut` snijdt hij de bon af |

## Een computer koppelen

1. Open in het dashboard de pagina "Bonnen" als eigenaar en kies "Printerstation koppelen".
2. Geef het station een naam en kies het papier.
3. Kopieer de stationcode en de sleutel. De sleutel zie je maar één keer.
4. Start het koppelen op de computer in de winkel, in de map `shop/`.

macOS:

```zsh
read 'MINO_PRINT_STATION?Stationcode: '
read -s 'MINO_PRINT_KEY?Printersleutel: '
export MINO_PRINT_KEY
bun run print:pair --site https://winkel.example.test --station "$MINO_PRINT_STATION"
unset MINO_PRINT_KEY
```

Windows (PowerShell):

```powershell
$station = Read-Host 'Stationcode'
$secret = Read-Host 'Printersleutel' -AsSecureString
$env:MINO_PRINT_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
try {
    bun run print:pair --site https://winkel.example.test --station $station
} finally {
    Remove-Item Env:MINO_PRINT_KEY
    $secret.Dispose()
}
```

De sleutel staat daarna in de sleutelhanger van macOS of in Referentiebeheer van Windows, vast aan het adres van de winkel en de stationcode. Zet hem nooit in een snelkoppeling, taak of bestand. Geef elke computer een eigen station.

5. Sluit het venster met de sleutel en kies het station als standaard bij "Printerinstellingen".
6. Druk één bon af en kijk of hij goed uit de printer komt. Zet pas daarna het automatisch vrijgeven aan.

## Starten

```sh
bun run print:connector --site https://winkel.example.test --station STATIONCODE --printer PRINTERADRES
```

| Keuze           | Doet                                                       |
| --------------- | ---------------------------------------------------------- |
| `--once`        | Vraagt één keer om werk en stopt                           |
| `--cut`         | Snijdt de bon af, alleen met `tcp`                         |
| `--browser PAD` | Een Chrome of Edge op een andere plaats                    |
| `--journal PAD` | Een andere plaats voor het eigen lijstje van het programma |

## Vanzelf starten na het aanmelden

Gebruik het account waarmee de sleutel is opgeslagen, anders kan het programma hem niet lezen.

**Windows**, in Taakplanner:

1. Maak een taak met de trigger "Bij aanmelden" van dat account.
2. Programma: het volledige pad van `bun.exe`. Argumenten: `packages\connector\src\print-connector\main.ts --site ... --station ... --printer ...`. Beginnen in: het volledige pad van de map `shop`.
3. Laat de taak opnieuw starten na een fout, en laat geen tweede tegelijk draaien.

**macOS**, met een LaunchAgent van dat account in `~/Library/LaunchAgents/`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>test.example.print-connector</string>
    <key>ProgramArguments</key>
    <array>
        <string>/VOLLEDIG/PAD/bun</string>
        <string>packages/connector/src/print-connector/main.ts</string>
        <string>--site</string>
        <string>https://winkel.example.test</string>
        <string>--station</string>
        <string>STATIONCODE</string>
        <string>--printer</string>
        <string>PRINTERADRES</string>
    </array>
    <key>WorkingDirectory</key>
    <string>/VOLLEDIG/PAD/shop</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
</dict>
</plist>
```

Zet hem aan met `launchctl bootstrap gui/$(id -u) PAD-VAN-HET-BESTAND`.

## Een gekoppelde computer naar deze map verhuizen

Een computer die met de vorige winkel is gekoppeld, blijft gekoppeld: het adres van de winkel, de stationcode en de sleutel blijven gelijk. Alleen het startcommando wijst nog naar de oude map `assets/print-connector/`.

1. Haal de nieuwste versie op en voer `bun install` uit in `shop/`.
2. Stop de oude taak of LaunchAgent.
3. Verander het pad van het programma en de werkmap zoals hierboven. Laat `--site`, `--station` en `--printer` precies zoals ze waren.
4. Start de taak en kijk of de pagina "Bonnen" binnen 45 seconden "Connector online" zegt.

Doe dit op elke computer voordat de oude map wordt verwijderd. Opnieuw koppelen is niet nodig. Laat het lijstje van het programma staan, in `~/Library/Application Support/MinoPrintConnector/` of `%LOCALAPPDATA%\MinoPrintConnector\`.

## Als er iets misgaat

| Wat je ziet                                      | Wat je doet                                                                                                                 |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| "Connector offline"                              | Kijk of de computer aan staat, is aangemeld en internet heeft. Start de taak opnieuw                                        |
| "De printer reageert niet."                      | Kijk naar stroom, papier, netwerk en het adres van de printer                                                               |
| "Printserver heeft de aanvraag geweigerd (401)." | Het station is ingetrokken of de sleutel klopt niet. Koppel een nieuw station                                               |
| "Mislukt"                                        | De bon is zeker niet afgedrukt. Kies "Opnieuw proberen"                                                                     |
| "Controleer de printer"                          | De bon is misschien wel afgedrukt. Kijk eerst bij de printer. Ligt hij er niet, kies dan "Opnieuw proberen" en bevestig het |
| "Bestelling gewijzigd"                           | Annuleer de taak en kies "Nieuwe afdrukopdracht"                                                                            |
| "De bon kon niet als PDF worden voorbereid."     | Werk Chrome of Edge bij, of geef het pad op met `--browser`                                                                 |

Verwijder nooit het lijstje van het programma om een bon nog eens te laten afdrukken: het voorkomt dubbele bonnen. "Verzonden" betekent dat de printer de bon heeft gekregen, niet dat er papier uit kwam.

## Proberen zonder printer

`bun run printer` start een nep-printer en noemt de adressen voor `--printer`. Voor de winkel op je eigen computer zet je `NODE_EXTRA_CA_CERTS` op het bestand met het certificaat.
