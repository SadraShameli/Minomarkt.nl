import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderCancelled = defineMessage({
    kind: MessageKind.OrderCancelled,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Geannuleerd',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} geannuleerd`, shop),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            showsContact={false}
            text={`Je bestelling ${order.number} is geannuleerd. Heb je vragen? Neem dan contact met ons op, we helpen je graag verder.`}
            title="Je bestelling is geannuleerd"
        />
    ),
    isStillUseful: whileOrderIs(OrderState.Cancelled),
});
