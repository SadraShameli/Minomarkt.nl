import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'Adres',
    alsoOnCard: 'Menüde bunlar da var',
    alsoOrderVia: '{service} üzerinden de sipariş ver',
    call: 'Ara',
    callNumber: 'Ara: {phone}',
    chooseGlaze: 'Glazürünü seç',
    continued: '{title} · devamı',
    delivery: 'Teslimat',
    deliveryVia: 'Teslimat: {service}',
    halal: '%100 helal',
    hours: {
        closed: 'kapalı',
        daily: 'her gün',
        pair: '{first} ve {last}',
        title: 'Çalışma saatleri',
    },
    inStore: 'Markette',
    orderAndPickUp: 'Sipariş ver ve gel al',
    orderOnline: 'Online sipariş ver ve gel al',
    orOrderVia: 'Ya da {service} üzerinden sipariş ver',
    pickup: 'Gel al',
    pickupOrVisit: 'Gel al ya da uğra',
    pickupVia: 'Gel al: {site}',
    price: {
        extra: '{choice} + {amount}',
        from: 'En az',
        fromOf: '{dish} en az',
        with: '{side} ile + {amount}',
    },
    sides: {
        back: 'Arka yüz',
        front: 'Ön yüz',
        inside: 'İç yüz',
        outside: 'Dış yüz',
    },
    tableCards: {
        grill: 'Izgara kartı',
        kapsalon: 'Kapsalon kartı',
    },
    titles: {
        more: 'dahası',
        three: '{first}, {second} ve {last}',
        two: '{first} ve {last}',
    },
};
