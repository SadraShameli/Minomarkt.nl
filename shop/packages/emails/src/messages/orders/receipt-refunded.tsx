import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { ReceiptMail } from '../../layout/receipt-mail.tsx';
import { ReceiptValues } from '../../lib/receipt-values.ts';
import { always } from '../../lib/useful.ts';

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
