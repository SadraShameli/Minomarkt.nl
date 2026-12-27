import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'Ara',
    all: 'Tümü',
    allResults: 'Tüm sonuçları gör',
    categories: 'Kategoriler',
    chooseDish: 'Bir yemek ya da kategori seç',
    clear: 'Temizle',
    count: '{count, plural, one {{count} sonuç} other {{count} sonuç}}',
    countFor:
        '“{word}” için {count, plural, one {{count} sonuç} other {{count} sonuç}}',
    failed:
        'Arama şu an çalışmıyor. Birazdan tekrar dene ya da menüden bir yemek seç.',
    favourites: 'Favoriler',
    findDish: 'Yemek ara',
    groups: {
        articles: 'Yemek rehberi',
        bundles: 'Paketler',
        pages: 'Sayfalar',
        products: 'Yemekler',
    },
    kind: 'Tür',
    noAnswerFor: '“{word}” için yanıt yok',
    noDishes: 'Yemek bulunamadı. Döner ya da pizza gibi başka bir kelime dene.',
    noneFor: '“{word}” için sonuç yok',
    noResults:
        'Sonuç bulunamadı. Döner ya da pizza gibi başka bir kelime dene.',
    notAnswered: {
        text: 'Birazdan tekrar dene ya da aşağıdan bir yemek veya kategori seç.',
        title: 'Arama şu an çalışmıyor',
    },
    onSite: 'Sitede ara',
    otherWord: 'Başka bir kelime dene',
    pager: 'Sayfalar: {title}',
    start: 'Ne arıyorsun?',
    suggestions: 'Arama önerileri',
    tryWord: 'Bir kelime dene',
    words: {
        baklava: 'baklava',
        burger: 'burger',
        catering: 'catering',
        kapsalon: 'kapsalon',
        pizza: 'pizza',
        salad: 'salata',
        sandwich: 'sandviç',
        turkishPizza: 'lahmacun',
    },
};
