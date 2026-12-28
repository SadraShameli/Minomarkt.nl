import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

interface TitledPage {
    readonly searchTitle: string;
    readonly title: string;
    readonly titleLanguages: readonly Locale[];
}

export function withBoardTitle<Page extends TitledPage>(
    page: Page,
    locale: Locale,
    usualTitle: string,
): Page {
    return locale === DEFAULT_LOCALE || page.titleLanguages.includes(locale)
        ? page
        : { ...page, searchTitle: '', title: usualTitle };
}
