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

export const orderOnHold = defineMessage({
    kind: MessageKind.OrderOnHold,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'In de wacht',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} wacht op je betaling`, shop),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text="We hebben je bestelling ontvangen en verwerken deze zodra de betaling is bevestigd."
            title="We wachten op je betaling"
        />
    ),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});
