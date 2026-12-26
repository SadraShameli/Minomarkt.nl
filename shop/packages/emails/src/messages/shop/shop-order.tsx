import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { ShopOrderMail } from '../../layout/order-mail.tsx';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { withShopName } from '../../lib/subject.ts';
import { always, whileOrderIs } from '../../lib/useful.ts';
import { fullName } from '../../lib/values.ts';

export const shopOrderNew = defineMessage({
    kind: MessageKind.ShopOrderNew,
    channel: MessageChannel.Email,
    group: MessageGroup.Shop,
    label: 'Nieuwe bestelling',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.OrderNew],
    subject: ({ order }, shop) =>
        withShopName(`Nieuwe bestelling #${order.number}`, shop),
    body: ({ order }, shop) => (
        <ShopOrderMail
            order={order}
            shop={shop}
            text={`Je hebt een nieuwe bestelling ontvangen van ${fullName(order.contact)}:`}
            title={`Nieuwe bestelling #${order.number}`}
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
        withShopName(`Bestelling #${order.number} geannuleerd`, shop),
    body: ({ order }, shop) => (
        <ShopOrderMail
            order={order}
            shop={shop}
            text={`Bestelling van ${fullName(order.contact)} is geannuleerd. Klik hieronder voor meer details.`}
            title={`Bestelling #${order.number} geannuleerd`}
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
        withShopName(`Betaling van bestelling #${order.number} mislukt`, shop),
    body: ({ order }, shop) => (
        <ShopOrderMail
            order={order}
            shop={shop}
            text={`Betaling voor de bestelling van ${fullName(order.contact)} is mislukt. Klik hieronder voor meer details.`}
            title={`Betaling van bestelling #${order.number} mislukt`}
        />
    ),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});
