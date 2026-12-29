import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import { isPrivateAddress } from '~/features/measuring';
import { NO_OWN_LINKS } from '~/lib/no-own-links';
import { addressIn, type PagePaths } from '~/lib/page-paths';
import { Parameter } from '~/lib/parameters';
import { routes } from '~/lib/routes';
import type { ArticleView } from '~/server/content/article';
import type { TopicView } from '~/server/content/articles';
import type { OpenPage } from '~/server/content/pages';
import type { SiteView } from '~/server/content/site';

import {
    categoryDescription,
    dishDescription,
    packageDescription,
    pickupSentence,
    tagDescription,
    termDescription,
    textDescription,
} from './descriptions';
import {
    type InLanguage,
    languageTag,
    offeredIn,
    type Place,
} from './in-language';
import { socialPhoto } from './social-photo';
import {
    categoryTitle,
    dishTitle,
    missingPageTitle,
    pageTitle,
    searchPageTitle,
    titleOfListPage,
} from './titles';

const FEED = {
    'application/rss+xml': [{ title: `${SHOP_NAME} » feed`, url: routes.feed }],
};
const ALL_OTHERS = 'x-default';
const OUT_OF_SEARCH = { follow: true, index: false } as const;
const CLOSED = { follow: false, index: false } as const;
const ICON_SIZE = 'any';

export interface MetadataFacts extends InLanguage {
    readonly place: Place;
    readonly site: SiteView;
    readonly siteAddress: string;
}

interface Described {
    readonly article?: { readonly changed: string; readonly made: string };
    readonly description: string;
    readonly isDish?: boolean;
    readonly isInSearch?: boolean;
    readonly pageNumber?: number;
    readonly paths: PagePaths;
    readonly photos: readonly (PhotoView | null)[];
    readonly title: string;
    readonly titleLanguages: readonly Locale[];
}

type Shown<Item> = { readonly paths: PagePaths } & Item;

function closed(title: string): Metadata {
    return { robots: CLOSED, title: { absolute: title } };
}

function wholeAddress(
    address: string,
    siteAddress: string,
    pageNumber: number,
): string {
    const whole = new URL(address, siteAddress);
    if (pageNumber > 1) {
        whole.searchParams.set(Parameter.Page, String(pageNumber));
    }
    return whole.href;
}

function describe(
    {
        article,
        description,
        isDish = false,
        isInSearch = true,
        pageNumber = 1,
        paths,
        photos,
        title: firstTitle,
        titleLanguages,
    }: Described,
    { locale, site, siteAddress, t }: MetadataFacts,
): Metadata {
    const title = titleOfListPage(firstTitle, pageNumber, { locale, t });
    if (isPrivateAddress(paths.nl)) {
        return closed(title);
    }
    const offered = offeredIn(titleLanguages);
    const pageIn = (language: Locale): string =>
        wholeAddress(addressIn(paths, language), siteAddress, pageNumber);
    const canonical = pageIn(
        offered.includes(locale) ? locale : DEFAULT_LOCALE,
    );
    const languages = {
        ...Object.fromEntries(
            offered.map((language) => [language, pageIn(language)]),
        ),
        [ALL_OTHERS]: pageIn(DEFAULT_LOCALE),
    };
    const photo = socialPhoto(
        [...photos, site.socialPhoto],
        siteAddress,
        title,
    );
    const images = photo === null ? undefined : [photo];
    const shared = {
        description: description || undefined,
        images,
        title,
    };
    const openGraph = {
        ...shared,
        locale: languageTag(locale).replace('-', '_'),
        siteName: SHOP_NAME,
        url: canonical,
    };
    return {
        alternates: { canonical, languages, types: FEED },
        description: shared.description,
        openGraph:
            article === undefined
                ? {
                      ...openGraph,
                      ...(!isDish && { type: 'website' as const }),
                  }
                : {
                      ...openGraph,
                      modifiedTime: article.changed,
                      publishedTime: article.made,
                      type: 'article',
                  },
        ...(!isInSearch && { robots: OUT_OF_SEARCH }),
        title: { absolute: title },
        twitter: { ...shared, card: 'summary_large_image' },
    };
}

export function siteMetadata({
    site: { icon },
    siteAddress,
}: Pick<MetadataFacts, 'site' | 'siteAddress'>): Metadata {
    return {
        formatDetection: NO_OWN_LINKS,
        icons:
            icon === null
                ? undefined
                : {
                      apple: icon.address,
                      icon: { sizes: ICON_SIZE, url: icon.address },
                  },
        metadataBase: new URL(siteAddress),
        title: SHOP_NAME,
    };
}

export function contentPageMetadata(
    page: Pick<
        OpenPage,
        | 'address'
        | 'isOutOfGoogle'
        | 'paths'
        | 'photo'
        | 'searchDescription'
        | 'searchTitle'
        | 'title'
        | 'titleLanguages'
    >,
    text: string,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    const { address, photo, searchDescription, searchTitle, title } = page;
    return describe(
        {
            description: textDescription({
                searchDescription,
                summary: '',
                text,
            }),
            isInSearch: !page.isOutOfGoogle,
            pageNumber,
            paths: page.paths ?? { nl: address },
            photos: [photo],
            title: pageTitle({ name: title, searchTitle }),
            titleLanguages: page.titleLanguages,
        },
        facts,
    );
}

export function topicMetadata(
    topic: Shown<Omit<TopicView, 'address' | 'id'>>,
    page: Pick<OpenPage, 'isOutOfGoogle' | 'photo' | 'titleLanguages'>,
    text: string,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    const { isOutOfGoogle, paths, searchDescription } = topic;
    return describe(
        {
            description: textDescription({
                searchDescription,
                summary: '',
                text,
            }),
            isInSearch: !isOutOfGoogle && !page.isOutOfGoogle,
            pageNumber,
            paths,
            photos: [page.photo],
            title: pageTitle(topic),
            titleLanguages: topic.titleLanguages.filter((language) =>
                page.titleLanguages.includes(language),
            ),
        },
        facts,
    );
}

export function menuBoardMetadata(
    page: Parameters<typeof contentPageMetadata>[0],
    text: string,
    facts: MetadataFacts,
): Metadata {
    return {
        ...contentPageMetadata(page, text, facts),
        robots: OUT_OF_SEARCH,
    };
}

export function articleMetadata(
    article: Omit<ArticleView, 'id' | 'text' | 'topic'>,
    facts: MetadataFacts,
): Metadata {
    const { address, date, photo, searchTitle, title, updatedAt } = article;
    return describe(
        {
            article: { changed: updatedAt, made: date },
            description: textDescription({ ...article, text: '' }),
            isInSearch: !article.isOutOfGoogle,
            paths: article.paths ?? { nl: address },
            photos: [photo],
            title: pageTitle({ name: title, searchTitle }),
            titleLanguages: article.titleLanguages,
        },
        facts,
    );
}

export function dishMetadata(
    dish: Shown<
        Pick<
            Dish,
            | 'description'
            | 'name'
            | 'photo'
            | 'searchDescription'
            | 'searchTitle'
            | 'text'
            | 'titleLanguages'
        >
    >,
    facts: MetadataFacts,
): Metadata {
    return describe(
        {
            description: dishDescription(dish, facts.place, facts),
            isDish: true,
            paths: dish.paths,
            photos: [dish.photo],
            title: dishTitle(dish, facts.place, facts),
            titleLanguages: dish.titleLanguages,
        },
        facts,
    );
}

export function categoryMetadata(
    category: Shown<
        Pick<
            Category,
            | 'name'
            | 'photo'
            | 'searchDescription'
            | 'searchTitle'
            | 'text'
            | 'titleLanguages'
        >
    >,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            description: categoryDescription(category, facts.place, facts),
            pageNumber,
            paths: category.paths,
            photos: [category.photo],
            title: categoryTitle(category, facts.place, facts),
            titleLanguages: category.titleLanguages,
        },
        facts,
    );
}

export function tagMetadata(
    {
        name,
        paths,
        titleLanguages,
    }: Shown<Pick<Dish['tags'][number], 'name' | 'titleLanguages'>>,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            description: `${tagDescription(name, facts)} ${pickupSentence(facts.place, facts)}`,
            pageNumber,
            paths,
            photos: [],
            title: pageTitle({ name, searchTitle: '' }),
            titleLanguages,
        },
        facts,
    );
}

export function termMetadata(
    term: Shown<Pick<Term, 'kind' | 'name' | 'text'>>,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            description: termDescription(term, facts),
            isInSearch: false,
            pageNumber,
            paths: term.paths,
            photos: [],
            title: pageTitle({ name: term.name, searchTitle: '' }),
            titleLanguages: LOCALES,
        },
        facts,
    );
}

export function packagesMetadata(
    page: {
        readonly address: string;
        readonly description: string;
        readonly photo: PhotoView | null;
        readonly title: string;
        readonly titleLanguages: readonly Locale[];
    },
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            description: page.description,
            pageNumber,
            paths: { nl: page.address },
            photos: [page.photo],
            title: pageTitle({ name: page.title, searchTitle: '' }),
            titleLanguages: page.titleLanguages,
        },
        facts,
    );
}

export function packageMetadata(
    shownPackage: Shown<
        Pick<
            Package,
            | 'description'
            | 'items'
            | 'name'
            | 'photo'
            | 'searchDescription'
            | 'searchTitle'
            | 'titleLanguages'
        >
    >,
    dishes: readonly Pick<Dish, 'id' | 'name'>[],
    facts: MetadataFacts,
): Metadata {
    return describe(
        {
            description: packageDescription(shownPackage, dishes, facts.locale),
            paths: shownPackage.paths,
            photos: [shownPackage.photo],
            title: pageTitle(shownPackage),
            titleLanguages: shownPackage.titleLanguages,
        },
        facts,
    );
}

export function searchMetadata(word: string, language: InLanguage): Metadata {
    return {
        robots: OUT_OF_SEARCH,
        title: { absolute: searchPageTitle(word, language) },
    };
}

export function missingMetadata(language: InLanguage): Metadata {
    return {
        robots: OUT_OF_SEARCH,
        title: { absolute: missingPageTitle(language) },
    };
}

export function closedMetadata(name: string): Metadata {
    return closed(pageTitle({ name, searchTitle: '' }));
}
