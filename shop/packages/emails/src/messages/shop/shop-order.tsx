import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { ShopOrderMail } from '@minomarkt/emails/layout/order-mail';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { always, whileOrderIs } from '@minomarkt/emails/lib/useful';
import { fullName } from '@minomarkt/emails/lib/values';

export const shopOrderNew = defineMessage({
    kind: MessageKind.ShopOrderNew,
    channel: MessageChannel.Email,
    group: MessageGroup.Shop,
    label: 'Nieuwe bestelling',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.OrderNew],
    subject: ({ order }, shop) =>
        `[${shop.name}]: Je hebt een nieuwe bestelling: #${order.number}`,
    body: ({ order }, shop) => (
        <ShopOrderMail
            order={order}
            shop={shop}
            text={`Je hebt een nieuwe bestelling ontvangen van ${fullName(order.contact)}:`}
            title={`Nieuwe bestelling: nr. ${order.number}`}
        />
    ),
    isStillUseful: always,
});

export const shopOrderCancelled = defineMessage({
    kind: MessageKind.ShopOrderCancelled,
    channel: MessageChannel.Email,
    group: MessageGroup.Shop,
    label: 'Bestelling geannuleerd',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.OrderCancelled],
    subject: ({ order }, shop) =>
        `[${shop.name}]: bestelling #${order.number} is geannuleerd`,
    body: ({ order }, shop) => (
        <ShopOrderMail
            order={order}
            shop={shop}
            text={`Bestelling van ${fullName(order.contact)} is geannuleerd. Klik hieronder voor meer details.`}
            title={`Bestelling geannuleerd: nr. ${order.number}`}
        />
    ),
    isStillUseful: always,
});

export const shopOrderFailed = defineMessage({
    kind: MessageKind.ShopOrderFailed,
    channel: MessageChannel.Email,
    group: MessageGroup.Shop,
    label: 'Bestelling mislukt',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.OrderFailed],
    subject: ({ order }, shop) =>
        `[${shop.name}]: bestelling #${order.number} is mislukt`,
    body: ({ order }, shop) => (
        <ShopOrderMail
            order={order}
            shop={shop}
            text={`Betaling voor de bestelling van ${fullName(order.contact)} is mislukt. Klik hieronder voor meer details.`}
            title={`Bestelling mislukt: nr. ${order.number}`}
        />
    ),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});
