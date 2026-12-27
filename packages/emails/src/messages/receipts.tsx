import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { ReceiptMail } from '@minomarkt/emails/layout/receipt-mail';
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always } from '@minomarkt/emails/lib/useful';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

export const receipt = defineMessage({
    kind: MessageKind.Receipt,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon',
    values: ReceiptValues,
    subject: ({ order }, shop) =>
        withShopName(`Bon van bestelling #${order.number}`, shop),
    body: (values, shop) => (
        <ReceiptMail
            shop={shop}
            text="Dit heb je bij ons gekocht:"
            title="Je bon"
            values={values}
        />
    ),
    isStillUseful: always,
});

export const receiptRefunded = defineMessage({
    kind: MessageKind.ReceiptRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, terugbetaald',
    values: ReceiptValues,
    subject: ({ order }, shop) =>
        `Je bestelling bij ${shop.name} met nr. ${order.number} is terugbetaald`,
    body: (values, shop) => (
        <ReceiptMail
            shop={shop}
            text={`Je bestelling bij ${shop.name} is terugbetaald.`}
            title={`Bestelling terugbetaald: ${values.order.number}`}
            values={values}
        />
    ),
    isStillUseful: always,
});

export const receiptPartRefunded = defineMessage({
    kind: MessageKind.ReceiptPartRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, gedeeltelijk terugbetaald',
    values: ReceiptValues,
    subject: ({ order }, shop) =>
        `Je bestelling bij ${shop.name} met nr. ${order.number} is gedeeltelijk terugbetaald`,
    body: (values, shop) => (
        <ReceiptMail
            shop={shop}
            text={`Je bestelling bij ${shop.name} is gedeeltelijk terugbetaald.`}
            title={`Gedeeltelijke terugbetaling: bestelling ${values.order.number}`}
            values={values}
        />
    ),
    isStillUseful: always,
});
