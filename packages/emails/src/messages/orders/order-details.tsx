import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { dateText } from '@minomarkt/emails/lib/dutch';
import { always } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

export const orderDetails = defineMessage({
    kind: MessageKind.OrderDetails,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Bestelgegevens',
    startsOn: false,
    values: OrderValues,
    subject: ({ order }, shop) =>
        `Details voor bestelling #${order.number} op ${shop.name}`,
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text={`Hier zijn de details van je bestelling van ${dateText(order.placedAt)}:`}
            title={`Details voor bestelling #${order.number}`}
        />
    ),
    isStillUseful: always,
});
