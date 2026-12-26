import { amountText } from '@minomarkt/shared/amounts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { momentText } from '../lib/dutch.ts';
import { whileOrderIs } from '../lib/useful.ts';
import { defineAlert, toOrder } from './alert.ts';

export const orderFailed = defineAlert(AlertKind.OrderFailed, {
    isSilent: true,
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
    label: 'Betaling mislukt',
    tell: ({ order: { heldUntil, number, openCents } }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `De betaling van ${amountText(openCents)} is mislukt.`,
            heldUntil === null
                ? 'De klant kan het nog een keer proberen.'
                : `De klant kan nog betalen tot ${momentText(heldUntil)}. Tot dan blijft de afhaaltijd bezet.`,
            'Je hoeft nog niets te maken.',
        ],
        title: `Betaling van bestelling #${number} mislukt`,
    }),
});
