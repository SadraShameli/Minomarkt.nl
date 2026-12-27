import { amountText } from '@minomarkt/shared/amounts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { dayText } from '../lib/dutch.ts';
import { defineAlert, toOrder } from './alert.ts';

export const outsideRefund = defineAlert(AlertKind.OutsideRefund, {
    label: 'Terugbetaald bij Mollie',
    tell: ({ amountCents, day, number }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `Op ${dayText(day)} is ${amountText(amountCents)} bij Mollie terugbetaald, buiten het dashboard om.`,
            'De bestelling houdt haar status. Betaal dit bedrag niet nog een keer terug.',
            'Doe een terugbetaling voortaan in het dashboard.',
        ],
        title: `Bestelling #${number} terugbetaald bij Mollie`,
    }),
});
