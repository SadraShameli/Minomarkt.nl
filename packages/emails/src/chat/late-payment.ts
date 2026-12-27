import { amountText } from '@minomarkt/shared/amounts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { LatePayment } from '@minomarkt/shared/values/order';

import { defineAlert, toOrder, toOtherTimes } from './alert.ts';

const WHAT_TO_DO = {
    [LatePayment.Full]:
        'De afhaaltijd is intussen vol. Maak de bestelling toch, of bel de klant voor een andere tijd.',
    [LatePayment.Over]:
        'De afhaaltijd kan niet meer. Bel de klant voor een nieuwe tijd.',
} as const satisfies Readonly<Record<LatePayment, string>>;

export const latePayment = defineAlert(AlertKind.LatePayment, {
    label: 'Betaling te laat binnen',
    tell: ({ amountCents, late, number }) => ({
        links: [toOrder(number), toOtherTimes(number)],
        paragraphs: [
            `${amountText(amountCents)} kwam binnen nadat de afhaaltijd was vrijgegeven. De bestelling is betaald.`,
            WHAT_TO_DO[late],
        ],
        title: `Late betaling voor bestelling #${number}`,
    }),
});
