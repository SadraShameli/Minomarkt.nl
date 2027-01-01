import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Ausstellungsdatum',
    difference: {
        subject:
            'Beleg über die Erstattung der Differenz für deine Bestellung Nr. {number} bei {shop}',
        text: 'Deine Bestellung bei {shop} wurde geändert. Hier ist der Beleg über die Differenz, die du zurückbekommst.',
    },
    number: 'Belegnummer',
    open: 'Beleg ansehen',
    partRefunded: {
        subject:
            'Deine Bestellung bei {shop}, Nr. {number}, wurde teilweise erstattet',
        text: 'Deine Bestellung bei {shop} wurde teilweise erstattet.',
    },
    receipt: {
        subject: 'Beleg zu Bestellung {number}',
        text: 'Das hast du bei uns gekauft:',
        title: 'Dein Beleg',
    },
    refunded: {
        subject: 'Deine Bestellung bei {shop}, Nr. {number}, wurde erstattet',
        text: 'Deine Bestellung bei {shop} wurde erstattet.',
    },
    refundedTotal: 'Erstattet inkl. MwSt.',
    total: 'Gesamt inkl. MwSt.',
    vat: 'MwSt. {rate}',
    vatNumber: 'USt-IdNr.',
    vatOnDeposit: 'MwSt. {rate} auf Pfand',
};
