import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: '{count, plural, one {{count} item} other {{count} items}} added again.',
        apart: 'The items from {name} are in your cart one by one, without the deal discount.',
        notAdded: '{name} wasn’t added.',
        notAsPackage: '{name} can’t be added as a deal.',
        nothing: 'None of the items from this order could be added again.',
        notPossible: 'This order couldn’t be repeated.',
        seeDish: 'See {name}',
        seePackage: 'See the deal',
        skipped: 'Some items aren’t available and were left out: {names}',
    },
    amounts: {
        coupon: 'Discount code {code}',
        couponFor:
            'Discount code {code} for {pieces, plural, one {{pieces} item} other {{pieces} items}}',
        deposit: 'Deposit',
        depositInside: 'of which deposit',
        points: 'Mino Points',
        subtotal: 'Subtotal',
        total: 'Total',
    },
    count: '<number>{count}</number> {count, plural, one {item} other {items}}',
    coupon: {
        apply: 'Apply',
        label: 'Discount code',
        missing: 'Enter a discount code.',
    },
    dish: 'Dish',
    empty: {
        button: 'Order food',
        text: 'Pick something tasty from our dishes.',
    },
    extras: 'Tasty extras',
    favourites: 'Favourites',
    goOn: 'Keep browsing',
    line: {
        amount: 'Quantity of {name}',
        change: 'Change',
        changeName: 'Change: {name}',
        pickupOn: 'Pickup on {day}',
        pieces: 'Quantity: {pieces}',
        remove: 'Remove {name}',
        removePackage: 'Remove meal deal {name}',
        saving: 'You save <amount>{amount}</amount>',
    },
    notices: {
        points: 'Your Mino Points balance has changed. Check your discount.',
        unpaid: 'You haven’t paid for this order yet.',
    },
    overview: {
        checkOut: 'Checkout',
        firstPickup: 'Next pickup time: {day} · {time}',
        noServiceCosts: 'No service fee for pickup',
        noTimes: 'No times available. <link>Contact us.</link>',
        title: 'Summary',
    },
    packages: 'See our meal deals',
    period: {
        both: '{days, plural, one {{days} day} other {{days} days}}, or {accountDays, plural, one {{accountDays} day} other {{accountDays} days}} with an account',
        same: '{days, plural, one {{days} day} other {{days} days}}',
    },
    placed: 'See your order',
    points: {
        guest: 'With an account you earn Mino Points on every order.',
        guestEarns:
            'With an account you’d earn <points>{earned}</points> {earned, plural, one {Mino Point} other {Mino Points}} (<amount>{amount}</amount>) on this order.',
        memberEarns:
            'You earn <points>{earned}</points> {earned, plural, one {Mino Point} other {Mino Points}} (<amount>{amount}</amount>) on this order.',
        needed: '<points>{needed}</points> more {needed, plural, one {point} other {points}} until <amount>{amount}</amount> off',
        progress: 'Progress to your Mino Points discount',
        progressValue:
            '{balance} of {goal} {goal, plural, one {point} other {points}}',
        signIn: 'Sign in or create an account',
        spend: 'Use points',
        spendable:
            'You have {balance} {balance, plural, one {Mino Point} other {Mino Points}}. Swap {balance, plural, one {it} other {them}} for <amount>{amount}</amount> off.',
    },
    retry: 'Try again',
    updated:
        'Cart updated: {count, plural, one {{count} item} other {{count} items}}, total {total}',
    welcome: {
        applied: 'The welcome discount is already in your cart.',
        available: 'It’s added to your cart automatically.',
        conditions: {
            first: 'For your first online order at Mino.',
            last: 'Only for online orders with pickup, not together with other discount codes.',
            minimum: 'When you order for {amount} or more.',
            until: 'Valid until {date}.',
        },
        copied: 'Copied',
        copy: 'Copy',
        discount: 'off',
        label: '{amount} off',
        orCode: 'Or use the code',
        order: 'Choose your dishes',
        selected: 'Selected',
        title: 'Welcome to Mino',
        toCart: 'See your cart',
        used: 'The welcome discount is only for your first online order.',
    },
};
