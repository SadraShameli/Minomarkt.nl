import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'Adres',
    alsoOrderVia: 'Zamów też przez {service}',
    call: 'Telefon',
    callNumber: 'Zadzwoń: {phone}',
    chooseGlaze: 'Wybierz glazurę',
    continued: '{title} · ciąg dalszy',
    delivery: 'Dostawa',
    deliveryVia: 'Dostawa przez {service}',
    halal: '100% halal',
    hours: {
        closed: 'zamknięte',
        daily: 'codziennie',
        pair: '{first} i {last}',
        title: 'Godziny otwarcia',
    },
    inStore: 'W sklepie',
    orderAndPickUp: 'Zamów i odbierz',
    orderOnline: 'Zamów online i odbierz',
    orOrderVia: 'Albo zamów przez {service}',
    pickup: 'Odbiór',
    pickupOrVisit: 'Odbierz albo wpadnij',
    pickupVia: 'Zamów na {site} z odbiorem na miejscu',
    price: {
        extra: '{choice} + {amount}',
        from: 'Od',
        fromOf: '{dish} od',
        with: '{side} + {amount}',
    },
    sides: {
        back: 'Tył',
        front: 'Przód',
        inside: 'Środek',
        outside: 'Strona zewnętrzna',
    },
    tableCards: {
        grill: 'Karta dań z grilla',
        kapsalon: 'Karta kapsalonów',
    },
    titles: {
        more: 'więcej',
        three: '{first}, {second} i {last}',
        two: '{first} i {last}',
    },
};
