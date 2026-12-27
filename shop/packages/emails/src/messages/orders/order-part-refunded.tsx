import * as z from 'zod';

import { amountText } from '@minomarkt/shared/amounts';
import { Cents } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp, RefundReceipt } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { always } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderPartRefunded = defineMessage({
    kind: MessageKind.OrderPartRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Gedeeltelijk terugbetaald',
    startsOn: true,
    values: OrderValues.extend({
        amountCents: Cents,
        changed: z.boolean(),
    }),
    subject: ({ order }, shop) =>
        `Je bestelling #${order.number} bij ${shop.name} is gedeeltelijk terugbetaald`,
    body: ({ amountCents, changed, order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text={
                changed
                    ? `Je bestelling is gewijzigd. Het verschil van ${amountText(amountCents)} gaat naar je terug.`
                    : 'Je bestelling is gedeeltelijk terugbetaald. Hieronder vind je de details.'
            }
            title={`Gedeeltelijke terugbetaling: bestelling ${order.number}`}
        >
            <RefundReceipt address={order.address} shop={shop} />
        </CustomerOrderMail>
    ),
    isStillUseful: always,
});
