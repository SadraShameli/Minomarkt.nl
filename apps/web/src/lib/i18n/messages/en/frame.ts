import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'Account',
    bar: {
        label: 'Order',
        order: 'Order online',
    },
    cart: 'Cart',
    cartCount: '{count, plural, one {{count} item} other {{count} items}}',
    close: 'Close',
    contact: 'Contact',
    footer: {
        follow: 'Follow us',
        navigation: 'Menu at the bottom of the site',
        partners: 'Parcel point',
        route: 'Get directions',
        visit: 'Visit us',
    },
    home: '{shop}, go to the home page',
    language: {
        current: 'Language: {language}',
        title: 'Language',
    },
    menu: 'Menu',
    navigation: 'Main navigation',
    search: 'Search',
    seeAll: 'See all',
    signIn: 'Sign in',
    skip: 'Skip to content',
};
