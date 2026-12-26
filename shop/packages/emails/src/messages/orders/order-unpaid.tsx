import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { OrderAgain, Paragraph, TextLink } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { onSite, LinkAddress } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const orderUnpaid = defineMessage({
    kind: MessageKind.OrderUnpaid,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Geannuleerd, niet betaald',
    startsOn: true,
    values: OrderValues.extend({
        payAddress: LinkAddress.nullable(),
    }),
    subject: ({ order }, shop) =>
        withShopName(`Betaling niet gelukt, bestelling #${order.number} geannuleerd`, shop),
    body: ({ order, payAddress }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            showsContact={false}
            text={`Omdat de betaling niet is gelukt, hebben we bestelling ${order.number} geannuleerd. Er is niets afgeschreven.`}
            title="Je betaling is niet gelukt"
        >
            <OrderAgain address={order.againAddress} shop={shop} />
            {payAddress && (
                <Paragraph>
                    Is je afhaalmoment nog vrij?{' '}
                    <TextLink href={onSite(payAddress, shop)}>
                        Betaal deze bestelling alsnog
                    </TextLink>
                </Paragraph>
            )}
        </CustomerOrderMail>
    ),
    isStillUseful: whileOrderIs(
        OrderState.PaymentExpired,
        OrderState.Cancelled,
    ),
});
