import type { Translated } from '@minomarkt/shared/translated';

import type { menu as source } from '~/lib/i18n/messages/nl/menu';

export const menu: Translated<typeof source> = {
    advice: {
        fewerOrOther: 'Daha az filtre dene ya da başka bir kategoriye bak.',
        filter: 'Başka bir filtre seç.',
        word: 'Başka bir kelime dene.',
        wordOrClear: 'Başka bir kelime dene ya da filtreleri temizle.',
        wordOrFewer: 'Başka bir kelime ya da daha az filtre dene.',
    },
    card: {
        about: '{category} hakkında',
        failed: 'Arama şu an çalışmıyor. Birazdan tekrar dene.',
        less: 'Daha az',
        more: 'Devamını oku',
        only: 'Yalnızca göster',
        orderDish: 'Sipariş et: {dish}',
        sections: 'Menü bölümleri',
        unavailable: 'Şu an yok',
        whole: 'Tüm menü',
        withExtra: 'Ekstra: {extra}',
        wordExample: 'Başka bir kelime dene, örneğin döner ya da pizza.',
    },
    catalogue: {
        allIngredients:
            '{count, plural, one {{count} malzemeyi göster} other {{count} malzemenin tümünü göster}}',
        allPizzas: 'Tüm pizzalar',
        bar: 'Kategori, filtreler ve arama',
        both: 'İkisi de',
        categories: 'Kategoriler',
        category: 'Kategori',
        chosen: 'seçildi',
        closeSearch: 'Aramayı kapat',
        dishes: 'Yemekler',
        everything: 'Hepsi',
        failed: {
            text: 'Birazdan tekrar dene ya da bir kategori seç.',
            title: 'Arama şu an çalışmıyor',
        },
        fewerIngredients: 'Daha az malzeme göster',
        filters: 'Filtreler',
        ingredients: 'Malzemeler',
        pages: 'Yemek sayfaları',
        pizzas: 'Pizzalar',
        preference: 'Tercih',
        removeFilter: '{filter} filtresini kaldır',
        search: 'Yemek ara',
        several:
            '{count, plural, one {{count} kategori} other {{count} kategori}}',
        show: '{results} göster',
        showResults: 'Sonuçları göster',
        side: 'Ara ve seç',
        toCart: 'Sepeti gör',
    },
    headings: {
        allergen: 'Kayıtlı alerjen içeren yemekler: {name}',
        category: '{name} sipariş et',
        ingredient: 'Şu malzemeyi içeren yemekler: {name}',
    },
    looking: 'Canın ne çekiyor?',
    noDishes: 'Yemek bulunamadı',
    orderPage: 'Yemek siparişi',
    packages: {
        compose: 'Menünü oluştur',
        none: 'Fırsat menüsü bulunamadı',
        pages: 'Fırsat menüsü sayfaları',
        search: 'Fırsat menüsü ara',
        snacks: 'Patates ve atıştırmalıklar',
    },
};
