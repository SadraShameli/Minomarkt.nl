export const pickup = {
    blocks: { times: 'Afhaalmomenten' },
    fields: {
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
    notices: {},
};
