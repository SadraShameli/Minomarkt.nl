<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

final class PrintConsoleLabels
{
    /** @return array<string, string> */
    public static function all(): array
    {
        return [
            'sound' => __('Geluid bij nieuwe taken', 'minomarkt'),
            'soundUnavailable' => __('Geluid is niet beschikbaar. Schakel het opnieuw in en controleer het browsergeluid.', 'minomarkt'),
            'testPrint' => __('Testbon / PDF', 'minomarkt'),
            'queue' => __('Printwachtrij', 'minomarkt'), 'history' => __('Verzonden en geannuleerd', 'minomarkt'),
            'search' => __('Zoek op bestelnummer, klant of taaknummer', 'minomarkt'), 'all' => __('Alle taken', 'minomarkt'),
            'pending' => __('Wachtend', 'minomarkt'), 'attention' => __('Aandacht nodig', 'minomarkt'),
            'deadline' => __('Uiterlijk', 'minomarkt'), 'created' => __('Besteld', 'minomarkt'), 'pickup' => __('Afhalen', 'minomarkt'),

            'payment' => __('Betaling', 'minomarkt'),
            'browserPrint' => __('PDF / testafdruk', 'minomarkt'), 'browserNotice' => __('Een browserafdruk wijzigt de taakstatus niet.', 'minomarkt'), 'attempt' => __('Poging', 'minomarkt'), 'previewFormat' => __('Voorbeeldformaat', 'minomarkt'), 'previewFormatHelp' => __('Dit formaat geldt voor het voorbeeld en de testafdruk. Printertaken houden hun eigen bonformaat.', 'minomarkt'), 'preview' => __('Bonvoorbeeld', 'minomarkt'), 'empty' => __('Geen printtaken in deze weergave.', 'minomarkt'),
            'noPickup' => __('Geen afhaaltijd', 'minomarkt'), 'overdue' => __('Afhaaltijd verstreken', 'minomarkt'),
            'printer' => __('Printerstation', 'minomarkt'),
            'online' => __('Connector online', 'minomarkt'), 'offline' => __('Connector offline', 'minomarkt'),
            'none' => __('Geen printerstation', 'minomarkt'), 'pair' => __('Printerstation koppelen', 'minomarkt'),
            'name' => __('Naam van dit printerstation', 'minomarkt'), 'layout' => __('Bonformaat', 'minomarkt'),
            'automatic' => __('Nieuwe betaalde bestellingen automatisch vrijgeven', 'minomarkt'),
            'settings' => __('Printerinstellingen', 'minomarkt'), 'save' => __('Opslaan', 'minomarkt'),
            'print' => __('Vrijgeven voor afdrukken', 'minomarkt'), 'retry' => __('Opnieuw proberen', 'minomarkt'),
            'reprint' => __('Nieuwe afdrukopdracht', 'minomarkt'), 'cancel' => __('Annuleren', 'minomarkt'),
            'uncertainConfirm' => __('De printer kan deze bon al hebben afgedrukt. Controleer de printer en bevestig dat je opnieuw wilt versturen.', 'minomarkt'),
            'revealKey' => __('Sleutel tonen', 'minomarkt'), 'hideKey' => __('Sleutel verbergen', 'minomarkt'), 'stationKey' => __('Kopieer deze sleutel nu naar de connector. De sleutel wordt niet opnieuw getoond.', 'minomarkt'),
            'back' => __('Terug naar wachtrij', 'minomarkt'), 'close' => __('Sluiten', 'minomarkt'), 'copied' => __('Gekopieerd', 'minomarkt'), 'copyFailed' => __('Kopiëren mislukt. Selecteer de sleutel en kopieer deze handmatig.', 'minomarkt'), 'copy' => __('Sleutel kopiëren', 'minomarkt'),
            'printerJobId' => __('Printeropdrachtnummer', 'minomarkt'), 'jobId' => __('Taaknummer', 'minomarkt'), 'jobHistory' => __('Taakgeschiedenis', 'minomarkt'),
            'submissionNotice' => __('Verzonden betekent dat de connector de opdracht heeft aangeboden. Dit bevestigt geen fysieke afdruk. Onzekere taken worden nooit automatisch herhaald.', 'minomarkt'),
            'selectOrder' => __('Selecteer een bestelling om de bon en taakgeschiedenis te bekijken.', 'minomarkt'),
            'refresh' => __('Vernieuwen', 'minomarkt'), 'revoke' => __('Koppeling intrekken', 'minomarkt'),
            'pendingRequest' => __('Een eerdere afdrukaanvraag is nog niet bevestigd. Vernieuw eerst de wachtrij.', 'minomarkt'), 'invalidResponse' => __('De printserver gaf geen geldig antwoord. Vernieuw de pagina.', 'minomarkt'), 'loading' => __('Wachtrij laden…', 'minomarkt'), 'sessionExpired' => __('Sessie verlopen. Vernieuw deze pagina en log opnieuw in.', 'minomarkt'),
            'noStation' => __('Koppel een printerstation en kies het bij de printerinstellingen. Een bonvoorbeeld opent zonder te printen.', 'minomarkt'),
            'moreJobs' => __('Alle actieve taken en de laatste afgeronde taken worden getoond.', 'minomarkt'),
        ];
    }
}
