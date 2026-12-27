import { SHOP_NAME } from '@minomarkt/shared/shop-name';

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
    city: string,
): string {
    return searchTitle.trim() || withShopName(`${name} bestellen in ${city}`);
}

export function searchPageTitle(words: string): string {
    return withShopName(`Zoekresultaten voor “${words}”`);
}

export function missingPageTitle(): string {
    return withShopName('Pagina niet gevonden');
}

export function titleOfListPage(title: string, pageNumber: number): string {
    return pageNumber > 1 ? `${title} | Pagina ${pageNumber}` : title;
}
