# Print console and connector

The WordPress Bonprinter page is the operator console. It shows order age, creation date,
payment state, pickup window and deadline in the shop timezone, the native WooCommerce edit link, receipt preview,
printer-station heartbeat, job state and attempt history. An optional sound alerts the
operator to new jobs after being enabled in that browser. Filters separate active work,
failures or uncertain submissions, and completed work. All active jobs are included; completed
work is limited to the latest 100 intents in the console, while its database history remains retained.
Selecting an order updates the side preview. Bonvoorbeeld opens a read-only receipt in a new tab.
Neither action prints, claims a job or changes its state. The separate PDF / testafdruk link keeps browser-based
Windows/macOS testing available without a paired printer; it never completes a durable job.

## Delivery model

Every print intent has a UUID and a unique request key. Retrying an HTTP request with the same
key returns the existing intent. Initial order events use a deterministic key, so repeated
payment/status events cannot generate another initial print. Explicit reprints get a new intent.
Concurrent claims use the project's MySQL named-lock mechanism and durable managed tables.
Each attempt has its own short-lived reservation token and station identity. Only that station
can start, renew or finish its attempt. Tokens are stored as hashes on the server.

The states are:

- `held`: an operator must select a station and release the job.
- `queued`: ready for the assigned station.
- `claimed`: a connector has reserved the job and is preparing it.
- `submitting`: printer submission may have started.
- `submitted`: the connector received its transport's submission result. This is not proof of paper output.
- `failed`: preparation or a known rejection failed. An operator may retry.
- `uncertain`: submission may have occurred but its result is unknown. An operator must inspect the printer before confirming a retry.
- `cancelled`: the job will not be claimed.

The lease lasts 120 seconds and the connector renews it while working. Expiry before submission
fails the attempt; expiry during submission marks it uncertain. Neither path automatically
prints again. Late results are accepted only for the original attempt and token; a later retry
invalidates the old token. History is retained for every transition and attempt.

The browser never marks jobs submitted. The previous print-dialog timeout acknowledgement
endpoint and browser auto-print loop have been removed. The connector checks the order and
receipt digest again before submission. A changed order requires cancelling that intent and
creating a new one. Job records store order IDs, receipt digests and operational metadata,
not copies of customer receipt content. The preview shows the current order.

Browser receipt titles suggest filenames such as
`minomarkt-bon-2026-11-07-bestelling-1658-a4.pdf` or the `80mm` equivalent.
The date is the order creation date in the shop timezone. Custom order references
also include the internal order ID to prevent sanitized references from colliding.
Test receipts use a separate timestamped name. Export names are presentation metadata
and do not affect the receipt digest used to authorize a submission or retry.

Old orders carrying the legacy pending flag are imported as held jobs. They are not released
automatically. The normal order-status and admin/CLI requeue paths feed the durable queue.
The old order metadata remains a compatibility projection for the administrative chat screens.

## Supported printer connections

The connector uses the project's Bun runtime and works with the same source on Windows and
macOS. It connects to network printers rather than relying on PDF-viewer shell verbs or
changing a user's Chrome profile.

- `ipp://` and `ipps://`: an IPP printer advertising PDF support. The connector checks whether
  it accepts jobs, renders the receipt in an isolated Chrome/Edge process, and records the IPP
  job ID returned by the printer. A4 PDFs have A4 pages; thermal PDFs have an 80 mm page whose
  height follows their content. The printer's own paper/tray configuration still has to match.
- `tcp://`: an Epson-compatible ESC/POS network receipt printer, normally port 9100. This
  adapter uses 48 columns and CP858 with ESC/POS code page 19. The optional `--cut` flag enables
  a cutter command. Confirm these settings against the chosen printer before shop use.
  TCP completion records data submission, not a physical-print acknowledgement.

A USB-only printer is not supported by these adapters. Choose an Ethernet/USB printer with a
verified IPP/PDF or compatible ESC/POS network interface and Windows/macOS support, or add a
separate adapter for its documented SDK. Do not assume that every 80 mm printer implements
these protocols or code pages.

For IPP, install Chrome or Edge. The connector detects the normal installations on Windows
and macOS, or accepts an absolute executable path through `--browser`. It creates and removes
its own temporary profile. Receipt scripts and external browser network requests are disabled;
CSS is fetched only from the paired site's origin. The operator's browser profile is untouched.

## Pair a station

1. Open Bonprinter as a WooCommerce manager or administrator.
2. Open Printerinstellingen, choose the format, enter a station name and select Koppelen.
3. Copy its station code and one-time key. The server stores only the key hash.
4. Pair the local connector, then close the one-time key panel.
5. Select the station as the default for its format. Enable automatic release only after a
   test order has successfully reached the intended printer.

Credentials go to macOS Keychain or Windows Credential Manager through the native keyring
binding. Credential entries are bound to both the site URL and station ID, so a development
database copy does not automatically reuse the production connector credential. They are not written to the repository, journal, command arguments or a settings file.
For temporary verification only, `MINO_PRINT_KEY` can supply the key in process memory.
The connector requires HTTPS for the WordPress site and does not follow credential redirects.

### macOS terminal

Run from the checkout root after `bun install`:

```zsh
read 'MINO_PRINT_STATION?Stationcode: '
read -s 'MINO_PRINT_KEY?Printersleutel: '
export MINO_PRINT_KEY
bun run print:pair --site https://minomarkt.nl --station "$MINO_PRINT_STATION"
unset MINO_PRINT_KEY
read 'MINO_PRINTER_URI?Printeradres: '
bun run print:connector --site https://minomarkt.nl --station "$MINO_PRINT_STATION" --printer "$MINO_PRINTER_URI"
```

For this checkout's HTTPS test site, use `https://minomarktnl.test` and trust its public CA
certificate in the connector process without disabling TLS verification:

```zsh
export NODE_EXTRA_CA_CERTS="$(mkcert -CAROOT)/rootCA.pem"
```

### Windows PowerShell

Run from the checkout root after installing Bun and running `bun install`:

```powershell
$minoStation = Read-Host 'Stationcode'
$minoSecret = Read-Host 'Printersleutel' -AsSecureString
$env:MINO_PRINT_KEY = [System.Net.NetworkCredential]::new('', $minoSecret).Password
try {
    bun run print:pair --site https://minomarkt.nl --station $minoStation
} finally {
    Remove-Item Env:MINO_PRINT_KEY
    $minoSecret.Dispose()
}
$minoPrinter = Read-Host 'Printeradres'
bun run print:connector --site https://minomarkt.nl --station $minoStation --printer $minoPrinter
```

Use `--once` to perform one polling cycle. Only use a real printer address when a physical print
is intended. The connector does not install a background task itself.

## Start after login

Pair a separate station for each computer/printer profile; do not copy a station key to another
computer. The operator console can be opened on other Windows/macOS browsers without pairing
a second connector. After printer qualification, configure one connector per paired station:

- Windows Task Scheduler: run the absolute `bun.exe` path at that operator's logon, with the
  absolute `assets/print-connector/main.ts` path and the site's public station/printer arguments.
  Set the checkout as the working directory, restart on failure, and prohibit overlapping runs.
- macOS: use a user LaunchAgent for the absolute Bun and entrypoint paths and the same arguments.
  Use the signed-in operator account so Keychain can unlock. Keep stderr/stdout logs local.

Neither task definition needs the key: it is loaded from that user's secure credential store.
Do not put a key in a shortcut, command argument, task definition or launch-agent environment.
No Windows task or macOS LaunchAgent is installed by the website or the current local setup.

## Recovery and limits

The local SQLite journal uses WAL and FULL synchronous commits and stores only attempt IDs,
digests, state and printer submission IDs. Its default location is the user's application-data
folder under MinoPrintConnector. `--journal` can select another app-owned location.
Never delete the journal to force another print. Use the console's retry or new-intent action.
If a native submission succeeds but the site cannot acknowledge it, the connector retries only
the result report, never the print. Its local journal remains evidence for manual reconciliation.

An IPP submission ID confirms printer acceptance, not that paper emerged. Paper jams, empty
rolls, cover state and completion events depend on the eventual printer's capabilities. This
implementation reports known submission failures and quarantines ambiguity. Hardware-specific
status polling can extend an adapter once the model is selected.

Production deployment, production pairing, installation of startup tasks and qualification
against the actual Windows/macOS machines and printer remain separate operational steps.
