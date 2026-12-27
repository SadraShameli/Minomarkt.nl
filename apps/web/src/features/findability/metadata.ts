import {
    languageAlternates,
    localizedPath,
} from '@minomarkt/shared/locale-path';
import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { LANGUAGES, type Locale } from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import { isPrivateAddress } from '~/features/measuring';
import { routes } from '~/lib/routes';
import type { ArticleView, TopicView } from '~/server/content/articles';
import type { OpenPage } from '~/server/content/pages';
import type { SiteView } from '~/server/content/site';

import {
    categoryDescription,
    dishDescription,
    packageDescription,
    tagDescription,
    termDescription,
    textDescription,
} from './descriptions';
import { socialPhoto } from './social-photo';
import {
    dishTitle,
    missingPageTitle,
    pageTitle,
    searchPageTitle,
    titleOfListPage,
} from './titles';

const FEED = {
    'application/rss+xml': [{ title: `${SHOP_NAME} » feed`, url: routes.feed }],
};
const PAGE_PARAMETER = '_paged';
const OUT_OF_SEARCH = { follow: true, index: false } as const;
const CLOSED = { follow: false, index: false } as const;
const ICON_SIZE = 'any';

export interface MetadataFacts {
    readonly locale: Locale;
    readonly place: Pick<CompanyForSite['address'], 'city' | 'locality'>;
    readonly site: SiteView;
    readonly siteAddress: string;
}

interface Described {
    readonly address: string;
    readonly article?: { readonly changed: string; readonly made: string };
    readonly description: string;
    readonly isDish?: boolean;
    readonly isInSearch?: boolean;
    readonly pageNumber?: number;
    readonly photos: readonly (PhotoView | null)[];
    readonly title: string;
}

type Shown<Item> = { readonly address: string } & Item;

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
        whole.searchParams.set(PAGE_PARAMETER, String(pageNumber));
    }
    return whole.href;
}

function describe(
    {
        address,
        article,
        description,
        isDish = false,
        isInSearch = true,
        pageNumber = 1,
        photos,
        title: firstTitle,
    }: Described,
    { locale, site, siteAddress }: MetadataFacts,
): Metadata {
    const title = titleOfListPage(firstTitle, pageNumber);
    if (isPrivateAddress(address)) {
        return closed(title);
    }
    const canonical = wholeAddress(
        localizedPath(address, locale),
        siteAddress,
        pageNumber,
    );
    const languages = Object.fromEntries(
        Object.entries(languageAlternates(address)).map(([language, page]) => [
            language,
            wholeAddress(page, siteAddress, pageNumber),
        ]),
    );
    const photo = socialPhoto([...photos, site.socialPhoto], siteAddress);
    const images = photo === null ? undefined : [photo];
    const shared = {
        description: description || undefined,
        images,
        title,
    };
    const openGraph = {
        ...shared,
        locale: LANGUAGES[locale].tag.replace('-', '_'),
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
                      ...(isDish ? {} : { type: 'website' as const }),
                  }
                : {
                      ...openGraph,
                      modifiedTime: article.changed,
                      publishedTime: article.made,
                      type: 'article',
                  },
        ...(isInSearch ? {} : { robots: OUT_OF_SEARCH }),
        title: { absolute: title },
        twitter: { ...shared, card: 'summary_large_image' },
    };
}

export function siteMetadata({
    site: { icon },
    siteAddress,
}: Pick<MetadataFacts, 'site' | 'siteAddress'>): Metadata {
    return {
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
        | 'photo'
        | 'searchDescription'
        | 'searchTitle'
        | 'title'
    >,
    text: string,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    const { address, photo, searchDescription, searchTitle, title } = page;
    return describe(
        {
            address,
            description: textDescription({
                searchDescription,
                summary: '',
                text,
            }),
            isInSearch: !page.isOutOfGoogle,
            pageNumber,
            photos: [photo],
            title: pageTitle({ name: title, searchTitle }),
        },
        facts,
    );
}

export function topicMetadata(
    topic: Omit<TopicView, 'id'>,
    page: Pick<OpenPage, 'isOutOfGoogle' | 'photo'>,
    text: string,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    const { address, isOutOfGoogle, searchDescription } = topic;
    return describe(
        {
            address,
            description: textDescription({
                searchDescription,
                summary: '',
                text,
            }),
            isInSearch: !isOutOfGoogle && !page.isOutOfGoogle,
            pageNumber,
            photos: [page.photo],
            title: pageTitle(topic),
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
            address,
            article: { changed: updatedAt, made: date },
            description: textDescription({ ...article, text: '' }),
            isInSearch: !article.isOutOfGoogle,
            photos: [photo],
            title: pageTitle({ name: title, searchTitle }),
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
        >
    >,
    facts: MetadataFacts,
): Metadata {
    return describe(
        {
            address: dish.address,
            description: dishDescription(dish, facts.place),
            isDish: true,
            photos: [dish.photo],
            title: dishTitle(dish, facts.place.city),
        },
        facts,
    );
}

export function categoryMetadata(
    category: Shown<
        Pick<
            Category,
            'name' | 'photo' | 'searchDescription' | 'searchTitle' | 'text'
        >
    >,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            address: category.address,
            description: categoryDescription(category, facts.place),
            pageNumber,
            photos: [category.photo],
            title: pageTitle(category),
        },
        facts,
    );
}

export function tagMetadata(
    { address, name }: Shown<{ readonly name: string }>,
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            address,
            description: tagDescription(name),
            pageNumber,
            photos: [],
            title: pageTitle({ name, searchTitle: '' }),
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
            address: term.address,
            description: termDescription(term),
            isInSearch: false,
            pageNumber,
            photos: [],
            title: pageTitle({ name: term.name, searchTitle: '' }),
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
    },
    facts: MetadataFacts,
    pageNumber = 1,
): Metadata {
    return describe(
        {
            address: page.address,
            description: page.description,
            pageNumber,
            photos: [page.photo],
            title: pageTitle({ name: page.title, searchTitle: '' }),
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
        >
    >,
    dishes: readonly Pick<Dish, 'id' | 'name'>[],
    facts: MetadataFacts,
): Metadata {
    return describe(
        {
            address: shownPackage.address,
            description: packageDescription(shownPackage, dishes),
            photos: [shownPackage.photo],
            title: pageTitle(shownPackage),
        },
        facts,
    );
}

export function searchMetadata(words: string): Metadata {
    return {
        robots: OUT_OF_SEARCH,
        title: { absolute: searchPageTitle(words) },
    };
}

export function missingMetadata(): Metadata {
    return {
        robots: OUT_OF_SEARCH,
        title: { absolute: missingPageTitle() },
    };
}

export function closedMetadata(name: string): Metadata {
    return closed(pageTitle({ name, searchTitle: '' }));
}
