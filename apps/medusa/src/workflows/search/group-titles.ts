import { Locale } from '@minomarkt/shared/values/locale';
import { GROUP_TITLES, ListGroup } from '@minomarkt/shared/values/search';

const { Articles, Dishes, Packages, Pages } = ListGroup;

export const GROUP_TITLES_IN: Readonly<
    Record<Locale, Readonly<Record<ListGroup, string>>>
> = {
    [Locale.Dutch]: GROUP_TITLES,
    [Locale.English]: {
        [Dishes]: 'Dishes',
        [Packages]: 'Packages',
        [Articles]: 'Good to know',
        [Pages]: 'Pages',
    },
    [Locale.German]: {
        [Dishes]: 'Gerichte',
        [Packages]: 'Pakete',
        [Articles]: 'Gut zu wissen',
        [Pages]: 'Seiten',
    },
    [Locale.Turkish]: {
        [Dishes]: 'Yemekler',
        [Packages]: 'Paketler',
        [Articles]: 'Faydalı bilgiler',
        [Pages]: 'Sayfalar',
    },
    [Locale.Arabic]: {
        [Dishes]: 'الأطباق',
        [Packages]: 'الباقات',
        [Articles]: 'معلومات مفيدة',
        [Pages]: 'الصفحات',
    },
    [Locale.Persian]: {
        [Dishes]: 'غذاها',
        [Packages]: 'پکیج‌ها',
        [Articles]: 'خوب است بدانید',
        [Pages]: 'صفحه‌ها',
    },
    [Locale.Polish]: {
        [Dishes]: 'Dania',
        [Packages]: 'Zestawy',
        [Articles]: 'Warto wiedzieć',
        [Pages]: 'Strony',
    },
    [Locale.Ukrainian]: {
        [Dishes]: 'Страви',
        [Packages]: 'Набори',
        [Articles]: 'Корисно знати',
        [Pages]: 'Сторінки',
    },
};
