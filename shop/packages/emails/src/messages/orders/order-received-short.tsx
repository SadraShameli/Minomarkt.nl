import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderReceivedShort = defineMessage({
    kind: MessageKind.OrderReceivedShort,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Bestelling ontvangen',
    startsOn: false,
    values: OrderValues,
    subject: (_, shop) => `Je bestelling bij ${shop.name} is ontvangen!`,
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text={`We hebben je bestelling #${order.number} ontvangen en verwerken deze nu.`}
            title="Bedankt voor je bestelling"
        />
    ),
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});
