import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Action, OrderHelp } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { onSite, LinkAddress } from '@minomarkt/emails/lib/addresses';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const paymentFailed = defineMessage({
    kind: MessageKind.PaymentFailed,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Betaling mislukt',
    startsOn: true,
    values: OrderValues.extend({ payAddress: LinkAddress }),
    subject: (_, shop) => `Je bestelling op ${shop.name} is mislukt`,
    body: ({ order, payAddress }, shop) => (
        <CustomerOrderMail
            closing={<OrderHelp shop={shop} />}
            order={order}
            shop={shop}
            text="Helaas is de betaling voor je bestelling mislukt. Probeer het opnieuw via onderstaande knop."
            title="Sorry, je bestelling is mislukt"
        >
            <Action href={onSite(payAddress, shop)}>
                Bestelling betalen
            </Action>
        </CustomerOrderMail>
    ),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});
