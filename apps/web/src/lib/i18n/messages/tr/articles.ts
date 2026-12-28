import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'Tümü',
    count: '{count, plural, one {{count} yazı} other {{count} yazı}}',
    minutes: '{minutes} dk okuma',
    noAnswer: 'Arama şu an çalışmıyor. Birazdan tekrar dene.',
    none: 'Yazı bulunamadı',
    otherFilter: 'Başka bir filtre seç.',
    otherWord: 'Başka bir kelime dene.',
    otherWordOrFilter: 'Başka bir kelime dene ya da filtreleri temizle.',
    pager: 'Yazı sayfaları',
    search: 'Yazı ara',
    topic: 'Konu',
};
