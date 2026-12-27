import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderCancelledShort = defineMessage({
    kind: MessageKind.OrderCancelledShort,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Geannuleerd, standaard',
    startsOn: false,
    values: OrderValues,
    subject: ({ order }, shop) =>
        `[${shop.name}]: Je bestelling met nr. ${order.number} is geannuleerd`,
    body: ({ order }, shop) => (
        <CustomerOrderMail
            greets={false}
            order={order}
            shop={shop}
            text={`We laten je weten dat je bestelling #${order.number} is geannuleerd.`}
            title={`Bestelling geannuleerd: nr. ${order.number}`}
        />
    ),
    isStillUseful: whileOrderIs(OrderState.Cancelled),
});
