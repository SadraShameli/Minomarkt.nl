import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            '{name} çeşitlerimize göz at. Online sipariş ver, yemeğini {town} {shop}’tan teslim al.',
        dish: '{town} {shop}’tan online sipariş ver, yemeğini gelip al.',
        tag: 'Bunlar “{name}” olarak işaretli yemeklerimiz.',
        term: {
            allergen:
                'Bu yemeklerde kayıtlı alerjen: {name}. Alerjin varsa sipariş vermeden önce bize ulaş.',
            diet: '“{name}” olarak sınıflandırılan yemeklerimize bak. Özel beslenme isteklerini sipariş vermeden önce bizimle konuş.',
            ingredient:
                'Bu malzemenin bulunduğu yemeklerimize bak: {name}. Her yemeğin malzemelerini ve seçeneklerini kontrol et.',
        },
    },
    structured: {
        menu: '{shop} menüsü',
        parking: 'Ücretsiz otopark',
        restaurant:
            '{town} {shop}: gel al için helal pizza, döner, burger, kapsalon ve ızgara tabakları.',
        summary:
            '{town} {shop}: gel al için helal pizza, burger ve kapsalon; ayrıca helal kasabı olan bir Türk ve İran süpermarketi.',
    },
    titles: {
        missing: 'Sayfa bulunamadı',
        order: '{town} {name} siparişi',
        page: 'Sayfa {page}',
        search: '“{word}” için arama sonuçları',
    },
    town: '{city, select, Alkmaar {Alkmaar’da} other {{city}}}',
};
