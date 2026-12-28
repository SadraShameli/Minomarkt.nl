import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled:
        'Order {number} at {shop} has been cancelled. Questions? Call {phone}.',
    confirmed:
        'Order {number} at {shop} received. Pickup: {moment}. View your order: {link}',
    delayed:
        'Your order {number} at {shop} will be ready a little later. New pickup time: {time}. Sorry for the wait!',
    greeting: 'Hi {name}!',
    greetingWithoutName: 'Hi!',
    late: 'We got your payment for order {number}, but your pickup time had already passed. Call us on {phone}.',
    moment: '{day} at {time}',
    noMoment: 'to be arranged',
    note: 'Message from {shop} about order {number}:',
    noteRest: '... Call us for the rest: {phone}',
    ready: 'Your order {number} at {shop} is ready for pickup.',
    unpaid: 'Order {number} has been cancelled because the payment didn’t go through. You haven’t been charged.',
};
