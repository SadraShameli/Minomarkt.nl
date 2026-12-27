import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'Hesap',
    bar: {
        label: 'Sipariş',
        order: 'Online sipariş',
    },
    cart: 'Sepet',
    cartCount: '{count, plural, one {{count} ürün} other {{count} ürün}}',
    close: 'Kapat',
    contact: 'İletişim',
    footer: {
        follow: 'Bizi takip et',
        navigation: 'Sayfa altı menüsü',
        partners: 'Kargo noktası',
        route: 'Yol tarifi',
        visit: 'Bize uğra',
    },
    home: '{shop}, ana sayfaya git',
    language: {
        current: 'Dil: {language}',
        title: 'Dil',
    },
    menu: 'Menü',
    navigation: 'Ana menü',
    search: 'Ara',
    seeAll: 'Tümünü gör',
    signIn: 'Giriş yap',
    skip: 'İçeriğe geç',
};
