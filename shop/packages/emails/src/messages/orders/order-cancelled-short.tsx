import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const orderCancelledShort = defineMessage({
    kind: MessageKind.OrderCancelledShort,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Geannuleerd, standaard',
    startsOn: false,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Je bestelling #${order.number} is geannuleerd`, shop),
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
