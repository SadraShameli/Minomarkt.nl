import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Date',
    number: 'Receipt number',
    open: 'View receipt',
    partRefunded: {
        subject:
            'Part of your order at {shop}, no. {number}, has been refunded',
        text: 'Part of your order at {shop} has been refunded.',
    },
    receipt: {
        subject: 'Receipt for order {number}',
        text: 'This is what you bought from us:',
        title: 'Your receipt',
    },
    refunded: {
        subject: 'Your order at {shop}, no. {number}, has been refunded',
        text: 'Your order at {shop} has been refunded.',
    },
    refundedTotal: 'Refunded including VAT',
    total: 'Total including VAT',
    vat: 'VAT {rate}',
    vatNumber: 'VAT {number}',
    vatOnDeposit: 'VAT {rate} on deposit',
};
