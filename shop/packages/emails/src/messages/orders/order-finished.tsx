import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { OrderHelp } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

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
