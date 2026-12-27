import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { ReceiptMail } from '@minomarkt/emails/layout/receipt-mail';
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always } from '@minomarkt/emails/lib/useful';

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
