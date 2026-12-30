import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'See all offers',
    badge: '{percent} off',
    bag: 'Fill your bag with today’s offers',
    coming: 'The next vouchers',
    deal: 'deal',
    discount: 'off',
    from: 'From {date}',
    label: 'Offers',
    left: '{days, plural, =0 {Today is the last day.} one {{days} day left.} other {{days} days left.}}',
    next: 'Next offer',
    none: 'There is no offer right now. Have another look soon.',
    period: {
        day: 'Today',
        month: 'This month',
        week: 'This week',
    },
    previous: 'Previous offer',
    rail: '{count, plural, one {One voucher} =2 {Two vouchers} =3 {Three vouchers} other {{count} vouchers}} and {amount} welcome discount',
    range: '{day} to {to}',
    rangeOfMonths: '{from} to {to}',
    see: 'View the dish',
    today: 'Today only.',
    until: 'Valid until {date}.',
    welcome: {
        applied: 'In your cart',
        code: 'Your code',
        copied: 'Copied',
        copy: 'Copy the code',
        first: 'First order',
        selected: 'Selected',
        tab: 'Welcome',
        table: '{amount} off your first online order',
        tag: 'First bag? Then {amount} off',
        tear: 'Tear off and copy',
        ticket: 'Welcome! A discount on your first online order',
        used: 'Used',
        usedTitle: 'You have already used your welcome discount',
    },
};
