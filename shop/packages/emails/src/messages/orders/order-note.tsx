import * as z from 'zod';

import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Quote } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const orderNote = defineMessage({
    kind: MessageKind.OrderNote,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Notitie bij bestelling',
    startsOn: true,
    values: OrderValues.extend({
        note: z.string().min(1).max(LONGEST_NOTE),
    }),
    subject: ({ order }, shop) =>
        withShopName(`Notitie bij bestelling #${order.number}`, shop),
    body: ({ note, order }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            text="Er is een notitie toegevoegd aan je bestelling:"
            title="Er is een notitie bij je bestelling"
        >
            <Quote>{note}</Quote>
        </CustomerOrderMail>
    ),
    isStillUseful: always,
});
