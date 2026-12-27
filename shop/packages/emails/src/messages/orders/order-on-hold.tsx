import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderOnHold = defineMessage({
    kind: MessageKind.OrderOnHold,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'In de wacht',
    startsOn: true,
    values: OrderValues,
    subject: (_, shop) => `Je bestelling bij ${shop.name} is ontvangen!`,
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text="We hebben je bestelling ontvangen en verwerken deze zodra de betaling is bevestigd."
            title="Bedankt voor je bestelling"
        />
    ),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});
