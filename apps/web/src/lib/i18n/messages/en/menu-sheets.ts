import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'Address',
    alsoOnCard: 'Also on the menu',
    alsoOrderVia: 'Also order via {service}',
    call: 'Call us',
    callNumber: 'Call {phone}',
    chooseGlaze: 'Choose your glaze',
    continued: '{title} · continued',
    delivery: 'Delivery',
    deliveryVia: 'Delivery via {service}',
    halal: '100% halal',
    hours: {
        closed: 'closed',
        daily: 'daily',
        pair: '{first} and {last}',
        title: 'Opening hours',
    },
    inStore: 'In the shop',
    orderAndPickUp: 'Order and pick up',
    orderOnline: 'Order online and pick up',
    orOrderVia: 'Or order via {service}',
    pickup: 'Pickup',
    pickupOrVisit: 'Pick up or drop by',
    pickupVia: 'Pickup via {site}',
    price: {
        extra: '{choice} + {amount}',
        from: 'From',
        fromOf: '{dish} from',
        with: 'with {side} + {amount}',
    },
    sides: {
        back: 'Back',
        front: 'Front',
        inside: 'Inside',
        outside: 'Outside',
    },
    tableCards: {
        grill: 'Grill card',
        kapsalon: 'Kapsalon card',
    },
    titles: {
        more: 'more',
        three: '{first}, {second} & {last}',
        two: '{first} & {last}',
    },
};
