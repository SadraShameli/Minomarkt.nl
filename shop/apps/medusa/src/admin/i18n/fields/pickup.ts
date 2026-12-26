export const pickup = {
    blocks: { days: 'Uitzonderingsdagen', times: 'Afhaalmomenten' },
    fields: {
        days: {
            closed: { label: 'Gesloten' },
            closes: {
                fault: 'De sluitingstijd moet later zijn dan de openingstijd.',
                label: 'Dicht',
            },
            day: { fault: 'Kies vandaag of een dag daarna.', label: 'Datum' },
            opens: { label: 'Open' },
            reason: { label: 'Reden' },
        },
        daysAhead: {
            fault: 'Vul een getal in van 1 tot en met 30.',
            hint: 'Klanten lezen dit aantal ook op de site.',
            label: 'Dagen vooruit',
        },
        holdMinutes: {
            fault: 'Vul een getal in van 5 tot en met 1440.',
            hint: 'In minuten. Daarna komt het moment weer vrij.',
            label: 'Onbetaalde bestelling houdt het moment vast',
        },
        leadMinutes: {
            fault: 'Vul 0 of meer minuten in.',
            hint: 'In minuten.',
            label: 'Voorbereidingstijd',
        },
        ordersPerSlot: {
            fault: 'Vul een getal in van 1 tot en met 50.',
            label: 'Bestellingen per moment',
        },
        slotMinutes: {
            fault: 'Vul 5 tot en met 240 minuten in, in stappen van 5.',
            hint: 'In minuten. Bestellingen die er al zijn houden hun eigen tijd.',
            label: 'Duur van een afhaalmoment',
        },
    },
    notices: {
        closed: 'Gesloten',
        days: 'Feestdagen, vakanties en dagen met andere tijden. Je ziet eerst welke bestellingen er al zijn.',
        failed: 'De dagen kunnen nu niet worden gelezen. Probeer het zo nog eens.',
        hours: 'Open van {{opens}} tot {{closes}}',
        keptHours: 'Na het openen: {{opens}} tot {{closes}}',
        noDays: 'Er zijn geen uitzonderingen.',
        ordinary: 'Gewone tijden terugzetten',
        reopen: 'Weer openen',
        save: 'Dag opslaan',
        who: 'Door {{person}}',
    },
};
