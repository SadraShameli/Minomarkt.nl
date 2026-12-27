import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'Nothing has been ordered yet. Is this okay?',
        gone: 'Gone',
        leave: 'Back to your order',
        now: 'Now:',
        was: 'Was:',
    },
    collect:
        'I understand that I pick up my order myself. We don’t deliver. By placing your order you agree to our <link>privacy policy</link>.',
    details: {
        addresses: 'Choose a saved address',
        confirmation: 'Your confirmation goes to <email>{email}</email>.',
        firstName: 'First name',
        lastName: 'Last name',
        news: 'Messages about your order go to <email>{email}</email>.',
        otherAddress: 'Another address',
        title: 'Your details',
    },
    empty: 'Add something to your cart first, then you can check out.',
    noAnswer: {
        cash: 'Something went wrong. Please try again. Not sure we got your order? Give us a call.',
        online: 'Something went wrong. Before you order again, check whether you’ve already been charged.',
    },
    orders: 'To your orders',
    payment: 'Payment',
    pickup: {
        day: 'Date',
        full: '{time} (full)',
        gone: 'Your pickup time of {time} is no longer available. Pick another time.',
        note: 'Notes',
        noteExample: 'E.g. trim the fat, coarse mince, etc.',
        noTimes:
            'There are no pickup times right now. <link>Contact us.</link>',
        preorder:
            'Your order has a pre-order in it. You can only pick it up on {day}.',
        time: 'Time',
        timeChoice: 'Pick a time',
        title: 'Pickup',
    },
    pickupWindow:
        'At checkout you pick a pickup time in slots of {slot, plural, one {{slot} minute} other {{slot} minutes}}, at least {lead, plural, one {{lead} minute} other {{lead} minutes}} after your order and up to {days, plural, one {{days} day} other {{days} days}} ahead.',
    pointsGone:
        'Your Mino Points balance has just changed and isn’t enough for this discount. We’ve removed the discount, so check the total and place your order again.',
    steps: {
        details: 'Details',
        filled: 'filled in',
        label: 'Steps',
        pickup: 'Pickup',
    },
    summary: {
        change: 'Change your cart',
        hide: 'Hide items',
        show: 'Show items',
        title: 'Your order',
    },
    testOrder: {
        button: 'To the dishes',
        text: 'You can now place one test order.',
        title: 'Test order',
    },
    title: 'Checkout',
};
