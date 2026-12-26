import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { ReceiptMail } from '../../layout/receipt-mail.tsx';
import { ReceiptValues } from '../../lib/receipt-values.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';

export const receiptPartRefunded = defineMessage({
    kind: MessageKind.ReceiptPartRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, gedeeltelijk terugbetaald',
    startsOn: false,
    values: ReceiptValues,
    subject: ({ order }, shop) =>
        withShopName(`Bon van de terugbetaling van bestelling #${order.number}`, shop),
    body: (values, shop) => (
        <ReceiptMail
            shop={shop}
            text={`Je bestelling bij ${shop.name} is gedeeltelijk terugbetaald.`}
            title="Je krijgt een deel terug"
            values={values}
        />
    ),
    isStillUseful: always,
});
