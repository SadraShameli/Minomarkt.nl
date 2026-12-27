import type { orders as source } from '@minomarkt/emails/texts/nl/orders';
import type { Translated } from '@minomarkt/shared/translated';

export const orders: Translated<typeof source> = {
    cancelled: {
        subject: 'Order {number} cancelled',
        text: 'Your order {number} has been cancelled. Any questions? Get in touch. We’re happy to help.',
        title: 'Your order has been cancelled',
    },
    cancelledShort: {
        subject: 'Your order no. {number} has been cancelled',
        text: 'Just to let you know: your order {number} has been cancelled.',
        title: 'Order cancelled: no. {number}',
    },
    confirmed: {
        late: 'Order {number} paid, please call us for a new pickup time',
        lateText:
            'We’ve received your payment, but your pickup time had already passed. Call us on {phone} and we’ll find a new time together.',
        noMoment: 'time to be arranged',
        subject: 'Order {number} received, pickup: {moment}',
        text: 'Thanks for your order at {shop}. We’ve received it and we’re getting to work.',
    },
    details: {
        subject: 'Details of order {number} at {shop}',
        text: 'Here are the details of the order you placed on {date}:',
        title: 'Details of order {number}',
    },
    finished: {
        subject: 'Your order {number} is complete',
        text: 'We’ve completed your order.',
        title: 'Your order is complete',
    },
    note: {
        subject: 'A note about your order at {shop}',
        text: 'We’ve added a note to your order:',
        title: 'A note about your order',
    },
    ready: {
        subject: 'Order {number} is ready for pickup',
        text: 'Good news: your order is ready and waiting for you.',
        title: 'Your order is ready',
    },
    received: {
        subject: 'We’ve received your order at {shop}!',
        text: 'We’ve received your order {number} and we’re working on it now.',
    },
    reminder: {
        subject: 'Today {time} → pick up order {number}',
        subjectWithoutTime: 'Today → pick up order {number}',
        text: 'A quick reminder: you’re picking up your order today. We’ll let you know as soon as it’s ready.',
        title: 'Reminder: pickup today',
    },
    thanks: 'Thanks for your order',
    withdrawal: {
        askedOn: 'Requested on',
        next: 'We’ll look at your request and contact you about the next steps, including the money you get back.',
        subject: 'We’ve received your request for order {number}',
        text: 'We’ve received your request to withdraw from this order.',
        title: 'We’ve received your request',
    },
};
