import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Issue date',
    difference: {
        subject:
            'Receipt for the difference you’re getting back from {shop}, order no. {number}',
        text: 'Your order at {shop} has been changed. This is the receipt for the difference you’re getting back.',
    },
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
    vatNumber: 'VAT',
    vatOnDeposit: 'VAT {rate} on deposit',
};
