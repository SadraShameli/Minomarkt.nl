import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Action, OrderHelp } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { onSite, LinkAddress } from '@minomarkt/emails/lib/addresses';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const paymentLink = defineMessage({
    kind: MessageKind.PaymentLink,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Betaallink',
    startsOn: true,
    values: OrderValues.extend({
        changed: z.boolean(),
        payAddress: LinkAddress,
    }),
    subject: ({ order }, shop) =>
        `Details voor bestelling #${order.number} op ${shop.name}`,
    body: ({ changed, order, payAddress }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text={
                changed
                    ? 'Je bestelling is gewijzigd. Betaal het verschil via onderstaande link of bij het afhalen:'
                    : 'Er is een bestelling voor je aangemaakt. Betaal via onderstaande link wanneer je er klaar voor bent:'
            }
            title={`Details voor bestelling #${order.number}`}
        >
            <Action href={onSite(payAddress, shop)}>
                Bestelling betalen
            </Action>
        </CustomerOrderMail>
    ),
    isStillUseful: whileOrderIs(
        OrderState.WaitingForPayment,
        ...TO_BE_PICKED_UP,
    ),
});
