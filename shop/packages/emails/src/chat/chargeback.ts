import { amountText } from '@minomarkt/shared/amounts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { dayText } from '../lib/dutch.ts';
import { defineAlert, toOrder } from './alert.ts';

export const chargeback = defineAlert(AlertKind.Chargeback, {
    label: 'Betaling teruggehaald',
    tell: ({ amountCents, day, number }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `Op ${dayText(day)} heeft de klant ${amountText(amountCents)} via de bank teruggehaald.`,
            'De bestelling houdt haar status. Betaal dit bedrag niet ook nog terug.',
            'Neem contact op met de klant als je niet weet waarom.',
        ],
        title: `Betaling van bestelling #${number} teruggehaald`,
    }),
});
