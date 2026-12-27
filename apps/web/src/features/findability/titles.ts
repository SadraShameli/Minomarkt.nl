import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';

import { type InLanguage, inTown, type Place } from './in-language';

export const LONGEST_TITLE = 60;

interface NamedPage {
    readonly name: string;
    readonly searchTitle: string;
}

export function lengthOf(text: string): number {
    return Array.from(text).length;
}

function withShopName(title: string): string {
    const whole = `${title} | ${SHOP_NAME}`;
    return lengthOf(whole) <= LONGEST_TITLE ? whole : title;
}

export function pageTitle({ name, searchTitle }: NamedPage): string {
    return searchTitle.trim() || withShopName(name);
}

export function dishTitle(
    { name, searchTitle }: NamedPage,
    place: Pick<Place, 'city'>,
    language: InLanguage,
): string {
    const town = inTown(place, language);
    return (
        searchTitle.trim() ||
        withShopName(language.t('titles.order', { name, town }))
    );
}

export function categoryTitle(
    page: NamedPage,
    place: Pick<Place, 'city'>,
    language: InLanguage,
): string {
    return language.locale === DEFAULT_LOCALE
        ? pageTitle(page)
        : dishTitle(page, place, language);
}

export function searchPageTitle(word: string, { t }: InLanguage): string {
    return withShopName(t('titles.search', { word }));
}

export function missingPageTitle({ t }: InLanguage): string {
    return withShopName(t('titles.missing'));
}

export function titleOfListPage(
    title: string,
    pageNumber: number,
    { t }: InLanguage,
): string {
    return pageNumber > 1
        ? `${title} | ${t('titles.page', { page: String(pageNumber) })}`
        : title;
}
