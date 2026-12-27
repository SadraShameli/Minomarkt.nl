export const orders = {
    cancelled: {
        subject: 'Bestelling {number} geannuleerd',
        text: 'Je bestelling {number} is geannuleerd. Heb je vragen? Neem dan contact met ons op, we helpen je graag verder.',
        title: 'Je bestelling is geannuleerd',
    },
    cancelledShort: {
        subject: 'Je bestelling met nr. {number} is geannuleerd',
        text: 'We laten je weten dat je bestelling {number} is geannuleerd.',
        title: 'Bestelling geannuleerd: nr. {number}',
    },
    confirmed: {
        late: 'Bestelling {number} betaald, bel ons voor een nieuw afhaalmoment',
        lateText:
            'Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op {phone}, dan spreken we een nieuw moment af.',
        noMoment: 'Nog niet ingepland',
        subject: 'Bestelling {number} ontvangen, klaar op {moment}',
        text: 'Bedankt voor je bestelling bij {shop}. We hebben deze ontvangen en gaan ermee aan de slag.',
    },
    details: {
        subject: 'Details voor bestelling {number} op {shop}',
        text: 'Hier zijn de details van je bestelling van {date}:',
        title: 'Details voor bestelling {number}',
    },
    finished: {
        subject: 'Je bestelling {number} is nu afgerond',
        text: 'We hebben je bestelling verwerkt.',
        title: 'Je bestelling is afgerond',
    },
    note: {
        subject: 'Er is een opmerking toegevoegd aan je bestelling {shop}',
        text: 'Er is een notitie toegevoegd aan je "bestelling": ',
        title: 'Een notitie is toegevoegd aan je bestelling',
    },
    ready: {
        subject: 'Bestelling {number} klaar om op te halen',
        text: 'Goed nieuws: je bestelling staat klaar om opgehaald te worden.',
        title: 'Je bestelling staat klaar',
    },
    received: {
        subject: 'Je bestelling bij {shop} is ontvangen!',
        text: 'We hebben je bestelling {number} ontvangen en verwerken deze nu.',
    },
    reminder: {
        subject: 'Vandaag {time} → bestelling {number} ophalen',
        subjectWithoutTime: 'Vandaag → bestelling {number} ophalen',
        text: 'Een korte herinnering aan je afhaalmoment van vandaag. We laten het je weten zodra je bestelling klaarstaat.',
        title: 'Herinnering: je afhaalmoment',
    },
    thanks: 'Bedankt voor je bestelling',
    withdrawal: {
        askedOn: 'Aangevraagd op',
        next: 'We bekijken je verzoek en nemen contact met je op over de volgende stappen, ook over het geld dat je terugkrijgt.',
        subject: 'Verzoek ontvangen voor bestelling {number}',
        text: 'We hebben je verzoek om deze bestelling te herroepen ontvangen.',
        title: 'Je verzoek is ontvangen',
    },
};
