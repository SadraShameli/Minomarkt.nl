import * as z from 'zod';

import { Cents } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { RefundReceipt } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { amountText } from '../../lib/dutch.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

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
        withShopName(`Bestelling #${order.number} gedeeltelijk terugbetaald`, shop),
    body: ({ amountCents, changed, order }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            text={
                changed
                    ? `Je bestelling is gewijzigd. Het verschil van ${amountText(amountCents)} gaat naar je terug.`
                    : 'Je bestelling is gedeeltelijk terugbetaald. Hieronder vind je de details.'
            }
            title="Je krijgt een deel terug"
        >
            <RefundReceipt address={order.address} shop={shop} />
        </CustomerOrderMail>
    ),
    isStillUseful: always,
});
