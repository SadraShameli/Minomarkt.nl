import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp, RefundReceipt } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { always } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderRefunded = defineMessage({
    kind: MessageKind.OrderRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Terugbetaald',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) =>
        `Je bestelling #${order.number} bij ${shop.name} is terugbetaald`,
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text="Je bestelling is terugbetaald. Hieronder vind je de details."
            title={`Bestelling terugbetaald: ${order.number}`}
        >
            <RefundReceipt address={order.address} shop={shop} />
        </CustomerOrderMail>
    ),
    isStillUseful: always,
});
