import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME, STORE_NAME } from '@minomarkt/shared/shop-name';
import {
    DEFAULT_LOCALE,
    LANGUAGES,
    LOCALES,
} from '@minomarkt/shared/values/locale';

import {
    type FactSettings,
    type InLanguage,
    orderingFacts,
    storeHours,
} from '~/blocks/ordering-facts/facts-from-settings';
import { withoutLinks } from '~/lib/link-in-text';
import { routes } from '~/lib/routes';

const MOST_ARTICLES = 50;
const OTHER_LANGUAGES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

interface NamedAddress {
    readonly address: string;
    readonly name: string;
}

interface ListedArticle {
    readonly address: string;
    readonly summary: string;
    readonly title: string;
}

export interface AiTextFacts {
    readonly articles: readonly ListedArticle[];
    readonly articlesPage: NamedAddress | null;
    readonly language: InLanguage;
    readonly menu: Pick<Menu, 'categories' | 'dishes'>;
    readonly menuAddress: string;
    readonly settings: FactSettings;
    readonly siteAddress: string;
    readonly storePages: readonly NamedAddress[];
}

function oneLine(text: string): string {
    return text.replaceAll(/\s+/gu, ' ').trim();
}

export function aiText(facts: AiTextFacts): string {
    const {
        articles,
        articlesPage,
        language,
        menu,
        menuAddress,
        settings,
        storePages,
    } = facts;
    const { city, locality } = settings.company.address;
    const link = (title: string, address: string, note = ''): string => {
        const line = `- [${oneLine(title)}](${new URL(address, facts.siteAddress).href})`;
        return note.trim() === '' ? line : `${line}: ${oneLine(note)}`;
    };
    const filled = menu.categories.filter(({ id }) =>
        menu.dishes.some(({ categoryIds }) => categoryIds.includes(id)),
    );
    const openHours = storeHours(settings, language);
    const storeLines = [
        ...(openHours === '' ? [] : [`- Openingstijden: ${openHours}`]),
        ...storePages.map(({ address, name }) => link(name, address)),
    ];
    const articleLines =
        articlesPage === null || articles.length === 0
            ? []
            : [
                  '',
                  `## ${articlesPage.name}`,
                  '',
                  ...articles
                      .slice(0, MOST_ARTICLES)
                      .map(({ address, summary, title }) =>
                          link(title, address, summary),
                      ),
              ];
    return `${[
        `# ${SHOP_NAME}`,
        '',
        `> Halal grill en winkel voor Turkse en Perzische boodschappen in ${locality === '' ? city : locality}, ${city}. Pizza’s, döner, kapsalons, schotels en salades om online te bestellen en af te halen.`,
        '',
        '## Praktisch',
        '',
        ...orderingFacts(settings, language).map(
            ({ label, text }) => `- ${label}: ${oneLine(text)}`,
        ),
        ...(storeLines.length === 0
            ? []
            : ['', `## ${STORE_NAME}`, '', ...storeLines]),
        '',
        '## Menu',
        '',
        link('Volledig menu met prijzen', menuAddress),
        ...filled.map(({ address, name, text }) =>
            link(name, routes.category({ address }), withoutLinks(text)),
        ),
        ...articleLines,
        '',
        '## Andere talen',
        '',
        'Elke pagina is er ook in deze talen, met een eigen adres in die taal.',
        '',
        ...OTHER_LANGUAGES.map((locale) =>
            link(LANGUAGES[locale].name, localizedPath(routes.home, locale)),
        ),
    ].join('\n')}\n`;
}
