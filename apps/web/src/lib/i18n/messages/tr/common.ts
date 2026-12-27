import type { Translated } from '@minomarkt/shared/translated';

import type { common as source } from '~/lib/i18n/messages/nl/common';

export const common: Translated<typeof source> = {
    form: {
        email: 'E-posta adresi',
        hide: 'Gizle<field>: şifre</field>',
        show: 'Göster<field>: şifre</field>',
    },
    home: 'Ana sayfa',
    toHome: 'Ana sayfaya dön',
    views: {
        categories: 'Kategoriler',
        contents: 'İçindekiler',
        dishes: 'Yemekler',
        moreAbout: '{name} hakkında daha fazla',
        nextArticles: 'Sonraki yazılar',
        nextDish: 'Sonraki yemek',
        nextPhotos: 'Sonraki fotoğraflar',
        nextReview: 'Sonraki yorum',
        order: 'Sipariş ver<dish>: {dish}</dish>',
        photos: 'Fotoğraflar',
        placeOf: '{name}, {place}/{count}',
        previousArticles: 'Önceki yazılar',
        previousDish: 'Önceki yemek',
        previousPhotos: 'Önceki fotoğraflar',
        previousReview: 'Önceki yorum',
        rateUs: 'Bizi Google’da değerlendir',
        slicesLeft:
            '{count, plural, one {{count} dilim} other {{count} dilim}} {dish, select, baklava {baklava} turkish {lahmacun} other {pizza}} kaldı',
        takeSlice:
            'Bir dilim {dish, select, baklava {baklava} turkish {lahmacun} other {pizza}} al',
    },
};
