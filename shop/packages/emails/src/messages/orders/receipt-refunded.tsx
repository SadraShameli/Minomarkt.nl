import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { ReceiptMail } from '../../layout/receipt-mail.tsx';
import { ReceiptValues } from '../../lib/receipt-values.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';

export const receiptRefunded = defineMessage({
    kind: MessageKind.ReceiptRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, terugbetaald',
    startsOn: false,
    values: ReceiptValues,
    subject: ({ order }, shop) =>
        withShopName(`Bon van de terugbetaling van bestelling #${order.number}`, shop),
    body: (values, shop) => (
        <ReceiptMail
            shop={shop}
            text={`Je bestelling bij ${shop.name} is terugbetaald.`}
            title="Je bestelling is terugbetaald"
            values={values}
        />
    ),
    isStillUseful: always,
});
