import {
    AlertKind,
    ChatTopic,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { whileOrderIs } from '../lib/useful.ts';
import { asLinks, defineAlert, toOrder } from './alert.ts';
import { nextStepButtons } from './order-buttons.ts';
import { Sign } from './texts.ts';
import { withPickup } from './with-pickup.ts';

export const orderDue = defineAlert(AlertKind.OrderDue, {
    isStillUseful: whileOrderIs(OrderState.Received, OrderState.Preparing),
    label: 'Bestelling binnen een uur klaarmaken',
    tell: (values) => ({
        ...withPickup(values),
        links: [...asLinks(nextStepButtons(values)), toOrder(values.number)],
        sign: Sign.Busy,
    }),
    topic: ChatTopic.Orders,
});
