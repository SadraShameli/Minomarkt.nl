import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Action, OrderHelp } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { onSite, LinkAddress } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const paymentFailed = defineMessage({
    kind: MessageKind.PaymentFailed,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Betaling mislukt',
    startsOn: true,
    values: OrderValues.extend({ payAddress: LinkAddress }),
    subject: ({ order }, shop) =>
        withShopName(`Je bestelling #${order.number} is mislukt`, shop),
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
