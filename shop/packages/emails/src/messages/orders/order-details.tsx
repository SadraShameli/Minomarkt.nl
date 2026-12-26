import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { OrderHelp } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { dateText } from '../../lib/dutch.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const orderDetails = defineMessage({
    kind: MessageKind.OrderDetails,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Bestelgegevens, betaald',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Details voor bestelling #${order.number}`, shop),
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
