export const payments = {
    amount: 'Bedrag',
    difference: {
        amount: 'Verschil dat je terugkrijgt',
        subject:
            'Je bestelling {number} bij {shop} is gewijzigd: je krijgt {amount} terug',
        text: 'Je bestelling is gewijzigd. Het verschil van {amount} gaat naar je terug.',
        title: 'Je krijgt het verschil terug: bestelling {number}',
    },
    failed: {
        subject: 'Je bestelling op {shop} is mislukt',
        text: 'Helaas is de betaling voor je bestelling mislukt. Probeer het opnieuw via onderstaande knop.',
        title: 'Sorry, je bestelling is mislukt',
    },
    link: {
        changed:
            'Je bestelling is gewijzigd. Betaal het verschil via onderstaande link of bij het afhalen:',
        changedSubject:
            'Je bestelling {number} bij {shop} is gewijzigd: betaal nog {amount}',
        changedTitle: 'Nog te betalen: bestelling {number}',
        text: 'Er is een bestelling voor je aangemaakt. Betaal via onderstaande link wanneer je er klaar voor bent:',
    },
    onHold: 'We hebben je bestelling ontvangen en verwerken deze zodra de betaling is bevestigd.',
    partRefunded: {
        subject:
            'Je bestelling {number} bij {shop} is gedeeltelijk terugbetaald',
        text: 'Je bestelling is gedeeltelijk terugbetaald. Hieronder vind je de details.',
        title: 'Gedeeltelijke terugbetaling: bestelling {number}',
    },
    pay: 'Bestelling betalen',
    refunded: {
        subject: 'Je bestelling {number} bij {shop} is terugbetaald',
        text: 'Je bestelling is terugbetaald. Hieronder vind je de details.',
        title: 'Bestelling terugbetaald: {number}',
    },
    returned: {
        subject: 'We betalen {amount} aan je terug',
        text: 'We kregen een betaling te veel van je. {amount} gaat terug naar je rekening.',
        title: 'Je krijgt geld terug',
    },
    unpaid: {
        stillFree:
            'Is je afhaalmoment nog vrij? <link>Betaal deze bestelling alsnog</link>',
        subject: 'Betaling niet gelukt, bestelling {number} geannuleerd',
        text: 'Omdat de betaling niet is gelukt, hebben we bestelling {number} geannuleerd. Er is niets afgeschreven.',
        title: 'Je betaling is niet gelukt',
    },
};
