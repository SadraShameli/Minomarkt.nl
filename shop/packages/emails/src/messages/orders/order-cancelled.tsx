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
