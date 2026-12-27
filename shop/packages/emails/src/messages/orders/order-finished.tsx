import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderFinished = defineMessage({
    kind: MessageKind.OrderFinished,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Bestelling afgerond',
    startsOn: false,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Je bestelling #${order.number} is nu afgerond`, shop),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text="We hebben je bestelling verwerkt."
            title="Je bestelling is afgerond"
        />
    ),
    isStillUseful: whileOrderIs(OrderState.PickedUp),
});
