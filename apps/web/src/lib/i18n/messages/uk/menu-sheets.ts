import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'Адреса',
    alsoOnCard: 'Також у меню',
    alsoOrderVia: 'Замовляйте також через {service}',
    call: 'Телефон',
    callNumber: 'Телефонуйте: {phone}',
    chooseGlaze: 'Оберіть глазур',
    continued: '{title} · далі',
    delivery: 'Доставка',
    deliveryVia: 'Доставка через {service}',
    halal: '100% халяль',
    hours: {
        closed: 'зачинено',
        daily: 'щодня',
        pair: '{first} і {last}',
        title: 'Години роботи',
    },
    inStore: 'У магазині',
    orderAndPickUp: 'Замовити й забрати',
    orderOnline: 'Замовити онлайн і забрати',
    orOrderVia: 'Або замовляйте через {service}',
    pickup: 'Самовивіз',
    pickupOrVisit: 'Заберіть або завітайте',
    pickupVia: 'Самовивіз через {site}',
    price: {
        extra: '{choice} + {amount}',
        from: 'Від',
        fromOf: '{dish} від',
        with: '{side} + {amount}',
    },
    sides: {
        back: 'Зворот',
        front: 'Лицьовий бік',
        inside: 'Усередині',
        outside: 'Зовні',
    },
    tableCards: {
        grill: 'Картка гриль',
        kapsalon: 'Картка капсалон',
    },
    titles: {
        more: 'інше',
        three: '{first}, {second} та {last}',
        two: '{first} та {last}',
    },
};
