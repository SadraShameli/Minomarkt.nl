import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { defineMessage, MessageGroup } from '../../define.ts';
import { OrderHelp } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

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
