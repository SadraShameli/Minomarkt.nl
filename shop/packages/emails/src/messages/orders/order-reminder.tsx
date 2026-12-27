import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { CustomerOrderMail } from '@minomarkt/emails/layout/order-mail';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { beforePickup } from '@minomarkt/emails/lib/useful';
import { OrderValues } from '@minomarkt/emails/lib/values';

export const orderReminder = defineMessage({
    kind: MessageKind.OrderReminder,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Afhaalherinnering',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(
            order.pickup
                ? `Vandaag ${order.pickup.start}–${order.pickup.end} → bestelling #${order.number} ophalen`
                : `Vandaag → bestelling #${order.number} ophalen`,
            shop,
        ),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            showsContact={false}
            text="Een korte herinnering aan je afhaalmoment van vandaag. We laten het je weten zodra je bestelling klaarstaat."
            title="Herinnering: je afhaalmoment"
        />
    ),
    isStillUseful: beforePickup,
});
