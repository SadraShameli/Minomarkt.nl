import {
    AlertKind,
    ChatTopic,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { dueText } from '../lib/alert-texts.ts';
import { whileOrderIs } from '../lib/useful.ts';
import { asLinks, defineAlert, toOrder } from './alert.ts';
import { nextStepButtons } from './order-buttons.ts';

export const orderDue = defineAlert(AlertKind.OrderDue, {
    isStillUseful: whileOrderIs(OrderState.Received, OrderState.Preparing),
    label: 'Bestelling binnen een uur klaarmaken',
    tell: (values) => ({
        ...dueText(values),
        links: [...asLinks(nextStepButtons(values)), toOrder(values.number)],
    }),
    topic: ChatTopic.Orders,
});
