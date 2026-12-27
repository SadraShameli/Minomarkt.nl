import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'Nothing has been ordered yet. Is this okay?',
        gone: 'Removed',
        leave: 'Back to your order',
        now: 'Now:',
        was: 'Was:',
    },
    collect:
        'I understand that I must pick up my order myself. We don’t deliver. By placing your order you agree to our <link>privacy policy</link>.',
    details: {
        addresses: 'Choose a saved address',
        confirmation: 'Your confirmation goes to <strong>{email}</strong>.',
        firstName: 'First name',
        lastName: 'Last name',
        news: 'Messages about your order go to <strong>{email}</strong>.',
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
            'Your order includes a pre-ordered item. You can only pick it up on {day}.',
        time: 'Time',
        timeChoice: 'Pick a time',
        title: 'Pickup',
    },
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
        button: 'View dishes',
        text: 'You can now place one test order.',
        title: 'Test order',
    },
    title: 'Checkout',
};
