import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { OrderHelp } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { IN_THE_KITCHEN, whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const orderReceivedShort = defineMessage({
    kind: MessageKind.OrderReceivedShort,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Bestelling ontvangen',
    startsOn: false,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} ontvangen`, shop),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            showsContact
            text={`We hebben je bestelling #${order.number} ontvangen en verwerken deze nu.`}
            title="Bedankt voor je bestelling"
        />
    ),
    isStillUseful: whileOrderIs(...IN_THE_KITCHEN),
});
