import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { whileOrderIs } from '../lib/useful.ts';
import { asLinks, defineAlert, toOrder } from './alert.ts';
import { delayButtons, nextStepButtons } from './order-buttons.ts';
import { withPickup } from './with-pickup.ts';

export const orderOverdue = defineAlert(AlertKind.OrderOverdue, {
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
    label: 'Bestelling over de afhaaltijd',
    tell: (values) => ({
        ...withPickup(values),
        links: [
            ...asLinks([...nextStepButtons(values), ...delayButtons(values)]),
            toOrder(values.number),
        ],
    }),
});
