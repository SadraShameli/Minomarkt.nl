import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { beforePickup } from '../../lib/useful.ts';
import { OrderValues } from '../../lib/values.ts';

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
