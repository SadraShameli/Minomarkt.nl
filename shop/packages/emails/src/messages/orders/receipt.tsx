import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { ReceiptMail } from '../../layout/receipt-mail.tsx';
import { ReceiptValues } from '../../lib/receipt-values.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';

export const receipt = defineMessage({
    kind: MessageKind.Receipt,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon',
    startsOn: false,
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
