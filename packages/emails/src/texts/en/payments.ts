import type { payments as source } from '@minomarkt/emails/texts/nl/payments';
import type { Translated } from '@minomarkt/shared/translated';

export const payments: Translated<typeof source> = {
    amount: 'Amount',
    failed: {
        subject: 'The payment for your order at {shop} didn’t go through',
        text: 'Unfortunately the payment for your order didn’t go through. Try again with the button below.',
        title: 'Sorry, your payment didn’t go through',
    },
    link: {
        changed:
            'Your order has been changed. Pay the difference with the link below or at pickup:',
        text: 'We’ve made an order for you. Pay with the link below whenever you’re ready:',
    },
    onHold: 'We’ve received your order. We’ll start on it as soon as your payment is confirmed.',
    partRefunded: {
        changed:
            'Your order has been changed. You’re getting the difference of {amount} back.',
        subject: 'Part of your order {number} at {shop} has been refunded',
        text: 'Part of your order has been refunded. You’ll find the details below.',
        title: 'Partial refund: order {number}',
    },
    pay: 'Pay for your order',
    refunded: {
        subject: 'Your order {number} at {shop} has been refunded',
        text: 'Your order has been refunded. You’ll find the details below.',
        title: 'Order refunded: {number}',
    },
    returned: {
        subject: 'You’re getting {amount} back',
        text: 'You paid us once too often. {amount} is on its way back to your account.',
        title: 'You’re getting money back',
    },
    unpaid: {
        stillFree:
            'Is your pickup time still free? <link>Pay for this order now</link>',
        subject: 'Payment didn’t go through, order {number} cancelled',
        text: 'The payment didn’t go through, so we’ve cancelled order {number}. You haven’t been charged.',
        title: 'Your payment didn’t go through',
    },
};
