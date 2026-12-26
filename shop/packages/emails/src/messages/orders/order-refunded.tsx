import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Paragraph, TextLink } from '../../layout/blocks.tsx';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { onSite, LinkAddress } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

export const orderRefunded = defineMessage({
    kind: MessageKind.OrderRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Terugbetaald',
    startsOn: true,
    values: OrderValues.extend({
        receiptAddress: LinkAddress.nullable(),
    }),
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} terugbetaald`, shop),
    body: ({ order, receiptAddress }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            text="Je bestelling is terugbetaald. Hieronder vind je de details."
            title="Je bestelling is terugbetaald"
        >
            {receiptAddress && (
                <Paragraph>
                    <TextLink href={onSite(receiptAddress, shop)}>
                        Bekijk de bon van je terugbetaling
                    </TextLink>
                </Paragraph>
            )}
        </CustomerOrderMail>
    ),
    isStillUseful: always,
});
