import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'آدرس',
    alsoOnCard: 'در منو هم هست',
    alsoOrderVia: 'از {service} هم سفارش دهید',
    call: 'تماس',
    callNumber: 'تماس با {phone}',
    chooseGlaze: 'سس روکش را انتخاب کنید',
    continued: '{title} · ادامه',
    delivery: 'ارسال با پیک',
    deliveryVia: 'ارسال از طریق {service}',
    halal: '100% حلال',
    hours: {
        closed: 'بسته',
        daily: 'هر روز',
        pair: '{first} و {last}',
        title: 'ساعت کاری',
    },
    inStore: 'در فروشگاه',
    orderAndPickUp: 'سفارش و تحویل حضوری',
    orderOnline: 'سفارش آنلاین و تحویل حضوری',
    orOrderVia: 'یا از {service} سفارش دهید',
    pickup: 'تحویل حضوری',
    pickupOrVisit: 'تحویل حضوری یا خرید در محل',
    pickupVia: 'تحویل حضوری از {site}',
    price: {
        extra: '{choice} + {amount}',
        from: 'از',
        fromOf: '{dish} از',
        with: 'با {side} + {amount}',
    },
    sides: {
        back: 'پشت',
        front: 'رو',
        inside: 'داخل',
        outside: 'بیرون',
    },
    tableCards: {
        grill: 'کارت گریل',
        kapsalon: 'کارت کاپسالون',
    },
    titles: {
        more: 'بیشتر',
        three: '{first}، {second} و {last}',
        two: '{first} و {last}',
    },
};
