import { Locale } from '@minomarkt/shared/values/locale';

export const SearchList = {
    Dishes: 'dishes',
    Site: 'site',
    SiteInEnglish: 'site_en',
    SiteInGerman: 'site_de',
    SiteInTurkish: 'site_tr',
    SiteInArabic: 'site_ar',
    SiteInPersian: 'site_fa',
    SiteInPolish: 'site_pl',
    SiteInUkrainian: 'site_uk',
} as const;

export type SearchList = (typeof SearchList)[keyof typeof SearchList];

export const SITE_LISTS: Readonly<Record<Locale, SearchList>> = {
    [Locale.Dutch]: SearchList.Site,
    [Locale.English]: SearchList.SiteInEnglish,
    [Locale.German]: SearchList.SiteInGerman,
    [Locale.Turkish]: SearchList.SiteInTurkish,
    [Locale.Arabic]: SearchList.SiteInArabic,
    [Locale.Persian]: SearchList.SiteInPersian,
    [Locale.Polish]: SearchList.SiteInPolish,
    [Locale.Ukrainian]: SearchList.SiteInUkrainian,
};

export const SEARCH_LISTS: readonly SearchList[] = [
    SearchList.Dishes,
    ...Object.values(SITE_LISTS),
];
