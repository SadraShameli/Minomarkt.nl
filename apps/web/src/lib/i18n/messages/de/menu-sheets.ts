import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'Adresse',
    alsoOnCard: 'Auch auf der Karte',
    alsoOrderVia: 'Bestell auch über {service}',
    call: 'Anrufen',
    callNumber: 'Ruf an: {phone}',
    chooseGlaze: 'Wähl deine Glasur',
    continued: '{title} · Fortsetzung',
    delivery: 'Lieferung',
    deliveryVia: 'Lieferung über {service}',
    halal: '100 % halal',
    hours: {
        closed: 'geschlossen',
        daily: 'täglich',
        pair: '{first} und {last}',
        title: 'Öffnungszeiten',
    },
    inStore: 'Im Laden',
    orderAndPickUp: 'Bestellen und abholen',
    orderOnline: 'Online bestellen und abholen',
    orOrderVia: 'Oder bestell über {service}',
    pickup: 'Abholung',
    pickupOrVisit: 'Abholen oder vorbeikommen',
    pickupVia: 'Abholung über {site}',
    price: {
        extra: '{choice} + {amount}',
        from: 'Ab',
        fromOf: '{dish} ab',
        with: 'mit {side} + {amount}',
    },
    sides: {
        back: 'Rückseite',
        front: 'Vorderseite',
        inside: 'Innenseite',
        outside: 'Außenseite',
    },
    tableCards: {
        grill: 'Grillkarte',
        kapsalon: 'Kapsalon-Karte',
    },
    titles: {
        more: 'mehr',
        three: '{first}, {second} & {last}',
        two: '{first} & {last}',
    },
};
