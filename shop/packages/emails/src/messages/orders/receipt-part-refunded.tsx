import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { ReceiptMail } from '@minomarkt/emails/layout/receipt-mail';
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import { always } from '@minomarkt/emails/lib/useful';

export const receiptPartRefunded = defineMessage({
    kind: MessageKind.ReceiptPartRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, gedeeltelijk terugbetaald',
    startsOn: false,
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
