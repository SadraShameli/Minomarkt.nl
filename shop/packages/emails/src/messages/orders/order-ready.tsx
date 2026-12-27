import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { OrderAgain } from '@minomarkt/emails/layout/blocks';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderReady = defineMessage({
    kind: MessageKind.OrderReady,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Klaar om op te halen',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} klaar om op te halen`, shop),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            text="Goed nieuws: je bestelling staat klaar om opgehaald te worden."
            title="Je bestelling staat klaar"
        >
            <OrderAgain address={order.againAddress} shop={shop} />
        </CustomerOrderMail>
    ),
    isStillUseful: whileOrderIs(OrderState.Ready),
});
