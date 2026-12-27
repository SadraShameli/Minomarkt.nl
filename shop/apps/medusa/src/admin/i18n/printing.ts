export const printing = {
    actions: {
        cancel: 'Annuleren',
        print_again: 'Nieuwe afdrukopdracht',
        release: 'Vrijgeven voor afdrukken',
        retry: 'Opnieuw proberen',
    },
    board: {
        ago: '{{time}} geleden',
        attempt: 'Poging',
        attentionCount: '{{count}} met aandacht nodig',
        back: 'Terug naar wachtrij',
        created: 'Besteld',
        deadline: 'Uiterlijk',
        empty: 'Geen printtaken in deze weergave.',
        loading: 'Wachtrij laden…',
        moreJobs:
            'De nieuwste 100 wachtende en de laatste 100 afgeronde taken worden getoond.',
        noPickup: 'Geen afhaaltijd',
        old: 'Deze lijst is van {{time}}. Vernieuwen lukt nu niet.',
        overdue: 'Afhaaltijd verstreken',
        payment: 'Betaling',
        partPaid: '{{amount}} betaald',
        toPay: 'Nog te betalen {{amount}}',
        toReturn: 'Terugbetaling onderweg {{amount}}',
        refresh: 'Vernieuwen',
        search: 'Zoek op bestelnummer, klant of taaknummer',
        testPrint: 'Testbon / PDF',
        title: 'Bonnen',
        unreadable: 'Deze bestelling kan niet worden getoond',
        waitingCount: '{{count}} wachtend',
    },
    columns: {
        order: 'Bestelling',
        pickup: 'Afhalen en printer',
        state: 'Status en acties',
    },
    filters: {
        all: 'Alle taken',
        attention: 'Aandacht nodig',
        history: 'Verzonden en geannuleerd',
        queue: 'Printwachtrij',
    },
    invoice: {
        city: 'Plaats',
        company: 'Bedrijfsnaam',
        done: 'Factuur {{number}} is gemaakt.',
        make: 'Factuur maken',
        open: 'Factuur maken…',
        postcode: 'Postcode',
        reference: 'Kenmerk (mag leeg blijven)',
        street: 'Straat en huisnummer',
        title: 'Factuur maken',
        vat: 'Btw-nummer van het bedrijf (mag leeg blijven)',
    },
    kinds: {
        invoice: 'Factuur',
        receipt: 'Bon',
        refund_receipt: 'Terugbetaalbon',
    },
    menu: 'Bonnen',
    order: {
        failed: 'De bonnen van deze bestelling kunnen nu niet worden gelezen.',
        loading: 'Bonnen laden…',
        madeOn: 'Gemaakt op',
        retry: 'Opnieuw proberen',
        download: 'Bon downloaden',
        empty: 'Van deze bestelling is nog geen bon afgedrukt.',
        image: 'Afbeelding',
        pdf: 'PDF',
        printAgain: 'Bon opnieuw afdrukken',
        title: 'Bonnen',
    },
    pair: {
        close: 'Sluiten',
        copied: 'Gekopieerd',
        copy: 'Sleutel kopiëren',
        copyFailed:
            'Kopiëren mislukt. Selecteer de sleutel en kopieer deze handmatig.',
        hideKey: 'Sleutel verbergen',
        name: 'Naam van dit printerstation',
        paper: 'Bonformaat',
        revealKey: 'Sleutel tonen',
        revoke: 'Koppeling intrekken',
        stationId: 'Stationcode',
        stationKey:
            'Kopieer deze sleutel nu naar de connector. De sleutel wordt niet opnieuw getoond.',
        title: 'Printerstation koppelen',
    },
    papers: {
        a4: 'A4',
        thermal: '80 mm',
    },
    preview: {
        browserNotice: 'Een browserafdruk wijzigt de taakstatus niet.',
        browserPrint: 'PDF / testafdruk',
        format: 'Voorbeeldformaat',
        formatHelp:
            'Dit formaat geldt voor het voorbeeld en de testafdruk. Printertaken houden hun eigen bonformaat.',
        jobHistory: 'Taakgeschiedenis',
        jobId: 'Taaknummer',
        printerNumber: 'Printeropdrachtnummer',
        selectOrder:
            'Selecteer een bestelling om de bon en taakgeschiedenis te bekijken.',
        submissionNotice:
            'Verzonden betekent dat de connector de opdracht heeft aangeboden. Dit bevestigt geen fysieke afdruk. Onzekere taken worden nooit automatisch herhaald.',
        title: 'Bonvoorbeeld',
    },
    problems: {
        already_done: 'Dit is al gedaan.',
        already_done_by: 'Al vrijgegeven door {{person}}',
        busy: 'Iemand anders is hier net mee bezig. Probeer het zo nog eens.',
        details_missing: 'Vul alle verplichte velden in.',
        general: 'Dat is niet gelukt. Vernieuw de wachtrij en probeer het opnieuw.',
        invalid_answer:
            'De printserver gaf geen geldig antwoord. Vernieuw de pagina.',
        no_answer:
            'Een eerdere afdrukaanvraag is nog niet bevestigd. Vernieuw eerst de wachtrij.',
        not_allowed: 'Dit mag je niet doen.',
        not_found: 'Deze printtaak of bestelling bestaat niet meer.',
        not_possible_now:
            'De printtaak is gewijzigd. Vernieuw de wachtrij.',
        session_expired:
            'Sessie verlopen. Vernieuw deze pagina en log opnieuw in.',
        too_many_attempts:
            'Je hebt dit net te vaak gedaan. Wacht even en probeer het opnieuw.',
    },
    reasons: {
        changed: 'De printtaak is gewijzigd. Vernieuw de wachtrij.',
        check_printer:
            'Controleer eerst de printer voordat je een onzekere taak opnieuw verstuurt.',
        content_changed:
            'De bestelling is gewijzigd. Maak een nieuwe printopdracht.',
        job_active: 'Deze bestelling heeft al een actieve printtaak.',
        job_uncertain:
            'Controleer deze onzekere taak en bevestig een herpoging op de pagina Bonnen.',
        lease_invalid: 'Deze reservering is niet geldig.',
        no_station: 'Kies een actief printerstation voor dit bonformaat.',
        no_vat_number:
            'Vul eerst het btw-nummer van de winkel in. Zonder dat nummer kan er geen factuur worden gemaakt.',
        not_cancellable: 'Deze taak kan niet veilig worden geannuleerd.',
        not_received: 'Deze bestelling is nog niet ontvangen.',
        order_not_printable: 'Deze bestelling mag niet worden afgedrukt.',
        other_printer:
            'Een herpoging gebruikt dezelfde printer en hetzelfde bonformaat.',
        other_request:
            'Deze aanvraagcode hoort bij een andere printopdracht.',
        render_failed:
            'De bon kon niet worden gemaakt. Probeer het opnieuw of kies het andere formaat.',
    },
    settings: {
        automatic: 'Nieuwe betaalde bestellingen automatisch vrijgeven',
        noVatNumber:
            'Het btw-nummer van de winkel is niet ingevuld. Bonnen worden zonder dat nummer gemaakt en een factuur maken kan nog niet.',
        station: 'Standaard printerstation',
        title: 'Printerinstellingen',
    },
    sound: {
        label: 'Geluid bij nieuwe taken',
        unavailable:
            'Geluid is niet beschikbaar. Schakel het opnieuw in en controleer het browsergeluid.',
    },
    states: {
        cancelled: 'Geannuleerd',
        claimed: 'Voorbereiden',
        failed: 'Mislukt',
        held: 'Wacht op vrijgeven',
        queued: 'In de wachtrij',
        submitted: 'Verzonden naar printer',
        submitting: 'Verzenden',
        uncertain: 'Controleer de printer',
    },
    stations: {
        none: 'Geen printerstation',
        noStation:
            'Koppel een printerstation en kies het bij de printerinstellingen. Een bonvoorbeeld opent zonder te printen.',
        offline: 'Connector offline',
        online: 'Connector online',
        title: 'Printerstation',
    },
    ways: {
        applepay: 'Apple Pay',
        bancontact: 'Bancontact',
        cash: 'Contant bij afhalen',
        creditcard: 'Creditcard',
        ideal: 'iDEAL',
        online: 'Online',
        paypal: 'PayPal',
    },
};
