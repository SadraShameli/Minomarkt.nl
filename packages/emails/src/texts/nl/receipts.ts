export const receipts = {
    date: 'Datum',
    number: 'Bonnummer',
    open: 'Bon bekijken',
    partRefunded: {
        subject:
            'Je bestelling bij {shop} met nr. {number} is gedeeltelijk terugbetaald',
        text: 'Je bestelling bij {shop} is gedeeltelijk terugbetaald.',
    },
    receipt: {
        subject: 'Bon van bestelling {number}',
        text: 'Dit heb je bij ons "gekocht": ',
        title: 'Je bon',
    },
    refunded: {
        subject: 'Je bestelling bij {shop} met nr. {number} is terugbetaald',
        text: 'Je bestelling bij {shop} is terugbetaald.',
    },
    refundedTotal: 'Terugbetaald inclusief btw',
    total: 'Totaal inclusief btw',
    vat: 'Btw {rate}',
    vatNumber: 'Btw {number}',
    vatOnDeposit: 'Btw {rate} over statiegeld',
};
