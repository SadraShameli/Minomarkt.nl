import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'Кабінет',
    bar: {
        label: 'Замовлення',
        order: 'Замовити онлайн',
    },
    cart: 'Кошик',
    cartCount:
        '{count, plural, one {{count} товар} few {{count} товари} many {{count} товарів} other {{count} товару}}',
    close: 'Закрити',
    contact: 'Контакти',
    footer: {
        follow: 'Ми в соцмережах',
        navigation: 'Меню внизу сайту',
        partners: 'Пункт видачі посилок',
        route: 'Як дістатися',
        visit: 'Завітайте до нас',
    },
    home: '{shop}, на головну',
    language: {
        current: 'Мова: {language}',
        title: 'Мова',
    },
    menu: 'Меню',
    navigation: 'Головне меню',
    search: 'Пошук',
    seeAll: 'Переглянути все',
    signIn: 'Увійти',
    skip: 'До вмісту',
};
