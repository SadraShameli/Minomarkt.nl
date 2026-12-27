import * as z from 'zod';

import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderHelp, Quote } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { always } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderNote = defineMessage({
    kind: MessageKind.OrderNote,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Notitie bij bestelling',
    startsOn: true,
    values: OrderValues.extend({
        note: z.string().min(1).max(LONGEST_NOTE),
    }),
    subject: (_, shop) =>
        `Er is een opmerking toegevoegd aan je bestelling ${shop.name}`,
    body: ({ note, order }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text="Er is een notitie toegevoegd aan je bestelling:"
            title="Een notitie is toegevoegd aan je bestelling"
        >
            <Quote>{note}</Quote>
        </CustomerOrderMail>
    ),
    isStillUseful: always,
});
