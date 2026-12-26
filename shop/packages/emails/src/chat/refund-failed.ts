import { amountText } from '@minomarkt/shared/amounts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineAlert, toOrder } from './alert.ts';

export const refundFailed = defineAlert(AlertKind.RefundFailed, {
    label: 'Terugbetaling mislukt',
    tell: ({ amountCents, cancelRequested, number, reason }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `${amountText(amountCents)} is niet terugbetaald. ${reason}`,
            ...(cancelRequested
                ? [
                      'De bestelling staat op ‘Annulering aangevraagd’ tot het geld terug is.',
                  ]
                : []),
            'De eigenaar kan het in het dashboard opnieuw proberen, of het bedrag zelf teruggeven en dat daar noteren.',
        ],
        title: `Terugbetaling van bestelling #${number} mislukt`,
    }),
});
