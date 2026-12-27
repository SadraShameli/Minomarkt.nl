import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { ReceiptMail } from '@minomarkt/emails/layout/receipt-mail';
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import { always } from '@minomarkt/emails/lib/useful';

export const receiptRefunded = defineMessage({
    kind: MessageKind.ReceiptRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, terugbetaald',
    startsOn: false,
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
