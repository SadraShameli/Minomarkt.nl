import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { OrderAgain } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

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
            showsContact
            text="Goed nieuws: je bestelling staat klaar om opgehaald te worden."
            title="Je bestelling staat klaar"
        >
            <OrderAgain address={order.againAddress} shop={shop} />
        </CustomerOrderMail>
    ),
    isStillUseful: whileOrderIs(OrderState.Ready),
});
