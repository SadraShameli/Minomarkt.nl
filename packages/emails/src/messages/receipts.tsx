import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { ReceiptMail } from '@minomarkt/emails/layout/receipt-mail';
import { orderNumber } from '@minomarkt/emails/lib/order-number';
import { ReceiptValues } from '@minomarkt/emails/lib/receipt-values';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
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
    subject: ({ order }, shop, locale) =>
        withShopName(
            textIn(locale, 'receipts')('receipt.subject', {
                number: orderNumber(order.number, locale),
            }),
            shop,
        ),
    body: (values, shop, locale) => {
        const t = textIn(locale, 'receipts');

        return (
            <ReceiptMail
                locale={locale}
                shop={shop}
                text={t('receipt.text')}
                title={t('receipt.title')}
                values={values}
            />
        );
    },
    isStillUseful: always,
});

export const receiptRefunded = defineMessage({
    kind: MessageKind.ReceiptRefunded,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Kassabon, terugbetaald',
    values: ReceiptValues,
    subject: ({ order }, shop, locale) =>
        textIn(locale, 'receipts')('refunded.subject', {
            number: order.number,
            shop: shop.name,
        }),
    body: (values, shop, locale) => (
        <ReceiptMail
            locale={locale}
            shop={shop}
            text={textIn(locale, 'receipts')('refunded.text', {
                shop: shop.name,
            })}
            title={textIn(locale, 'payments')('refunded.title', {
                number: values.order.number,
            })}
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
    subject: ({ changed, order }, shop, locale) =>
        textIn(locale, 'receipts')(
            changed ? 'difference.subject' : 'partRefunded.subject',
            { number: order.number, shop: shop.name },
        ),
    body: (values, shop, locale) => (
        <ReceiptMail
            locale={locale}
            shop={shop}
            text={textIn(locale, 'receipts')(
                values.changed ? 'difference.text' : 'partRefunded.text',
                { shop: shop.name },
            )}
            title={textIn(locale, 'payments')(
                values.changed ? 'difference.title' : 'partRefunded.title',
                { number: values.order.number },
            )}
            values={values}
        />
    ),
    isStillUseful: always,
});
