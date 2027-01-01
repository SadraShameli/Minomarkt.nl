import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import * as z from 'zod';

import { environment } from '~/environment';
import { offeredIn } from '~/features/findability/in-language';
import { hasOwnHead } from '~/features/findability/own-head';
import { isPrivateAddress } from '~/features/measuring/private-address';
import { mayBeFound } from '~/features/search/content/page-records';
import {
    addressIn,
    mapPaths,
    type PagePaths,
    pathsOfItem,
} from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import {
    type ArticleSummary,
    readArticles,
    readTopics,
    type TopicView,
} from '~/server/content/articles';
import { readPages } from '~/server/content/page-list';
import { type OpenPage, readPage } from '~/server/content/pages';
import { readGlobal } from '~/server/content/site';
import { readFixedTitleLanguages } from '~/server/content/title-languages';
import { readMenu } from '~/server/shop';
import { articlesAddress } from '~/views/knowledge-base/list-address';

const MENU_BOARD = 'menu-board';
const KNOWLEDGE_BASE = 'knowledge-base';

const PackagesPageFacts = z.object({
    photoOfPackage: z.string().nullable(),
    updatedAt: z.string().nullable(),
});

type PackagesPageFacts = z.infer<typeof PackagesPageFacts>;

const OffersPageFacts = PackagesPageFacts.pick({ updatedAt: true });

type OffersPageFacts = z.infer<typeof OffersPageFacts>;

interface Listed {
    readonly changed: string | undefined;
    readonly paths: PagePaths;
    readonly photos: readonly (Photo | null)[];
    readonly titleLanguages: readonly Locale[];
}

function newestOf(moments: readonly (string | null)[]): string | undefined {
    return moments
        .filter((moment) => moment !== null)
        .toSorted((one, other) => Date.parse(other) - Date.parse(one))
        .at(0);
}

function photosIn(value: unknown): Photo[] {
    if (typeof value !== 'object' || value === null) {
        return [];
    }
    const photo = Photo.safeParse(value);
    return photo.success
        ? [photo.data]
        : Object.values(value).flatMap(photosIn);
}

function pathsOf({
    address,
    paths = { nl: address },
}: Pick<ArticleSummary, 'address' | 'paths'>): PagePaths {
    return paths;
}

function isForSearch({ blocks, isOutOfGoogle }: OpenPage): boolean {
    return (
        !isOutOfGoogle &&
        mayBeFound({ blocks }) &&
        blocks.every(({ blockType }) => blockType !== MENU_BOARD)
    );
}

async function readOpenPages(): Promise<OpenPage[]> {
    const open = (await readPages()).filter(
        ({ needsPassword }) => !needsPassword,
    );
    const pages = await Promise.all(
        open.map(({ address }) => readPage(address)),
    );
    return pages.filter((page) => page !== null && !page.needsPassword);
}

function listedPages(pages: readonly OpenPage[]): Listed[] {
    return pages
        .filter(isForSearch)
        .map(({ blocks, photo, text, titleLanguages, updatedAt, ...page }) => ({
            changed: updatedAt,
            paths: pathsOf(page),
            photos: photosIn([photo, blocks, text]),
            titleLanguages,
        }));
}

function listedArticles(articles: readonly ArticleSummary[]): Listed[] {
    return articles
        .filter(({ isOutOfGoogle }) => !isOutOfGoogle)
        .map(({ photo, titleLanguages, updatedAt, ...article }) => ({
            changed: updatedAt,
            paths: pathsOf(article),
            photos: [photo],
            titleLanguages,
        }));
}

function listedTopics(
    topics: readonly TopicView[],
    articles: readonly ArticleSummary[],
    pages: readonly OpenPage[],
): Listed[] {
    const list = pages
        .filter(isForSearch)
        .find(({ blocks }) =>
            blocks.some(({ blockType }) => blockType === KNOWLEDGE_BASE),
        );
    if (list === undefined) {
        return [];
    }
    return topics
        .filter((topic) => hasOwnHead(topic) && !topic.isOutOfGoogle)
        .flatMap(({ address, id, titleLanguages }) => {
            const within = articles.filter(({ topic }) => topic?.id === id);
            return within.length === 0
                ? []
                : [
                      {
                          changed: newestOf(
                              within.map(({ updatedAt }) => updatedAt),
                          ),
                          paths: mapPaths(pathsOf(list), (path) =>
                              articlesAddress(path, { topic: address }),
                          ),
                          photos: [],
                          titleLanguages: titleLanguages.filter((language) =>
                              list.titleLanguages.includes(language),
                          ),
                      },
                  ];
        });
}

function listedPackagesPage(
    { photoOfPackage, updatedAt }: PackagesPageFacts,
    { packages }: Menu,
    titleLanguages: readonly Locale[],
): Listed {
    const pictured = packages.find(({ id }) => id === photoOfPackage);
    return {
        changed: newestOf([
            updatedAt,
            ...packages.map((onePackage) => onePackage.updatedAt),
        ]),
        paths: { nl: routes.packages },
        photos: [pictured?.squarePhoto ?? pictured?.photo ?? null],
        titleLanguages,
    };
}

function listedOffersPage(
    { updatedAt }: OffersPageFacts,
    { dishes, offers }: Menu,
    titleLanguages: readonly Locale[],
): Listed {
    const offered = dishes.filter(({ id }) =>
        offers.some(({ dishId }) => dishId === id),
    );
    const dated = offered.length === 0 && updatedAt === null ? dishes : offered;
    return {
        changed: newestOf([updatedAt, ...dated.map((dish) => dish.updatedAt)]),
        paths: { nl: routes.offers },
        photos: [],
        titleLanguages,
    };
}

function listedTags({
    addresses,
    dishes,
}: Pick<Menu, 'addresses' | 'dishes'>): Listed[] {
    const tags = new Map(
        dishes.flatMap(({ tags: own }) =>
            own.map((tag) => [tag.address, tag] as const),
        ),
    );
    return [...tags.values()].map((tag) => ({
        changed: newestOf(
            dishes
                .filter((dish) =>
                    dish.tags.some(({ address }) => address === tag.address),
                )
                .map(({ updatedAt }) => updatedAt),
        ),
        paths: pathsOfItem(tag, routes.tag, addresses),
        photos: [],
        titleLanguages: tag.titleLanguages,
    }));
}

function listedMenu({
    addresses,
    categories,
    dishes,
    packages,
}: Menu): Listed[] {
    return [
        ...categories.map((category) => ({
            changed: category.updatedAt,
            paths: pathsOfItem(category, routes.category, addresses),
            photos: [category.photo],
            titleLanguages: category.titleLanguages,
        })),
        ...listedTags({ addresses, dishes }),
        ...packages.map((shownPackage) => ({
            changed: shownPackage.updatedAt,
            paths: pathsOfItem(shownPackage, routes.package, addresses),
            photos: [shownPackage.photo, shownPackage.squarePhoto],
            titleLanguages: shownPackage.titleLanguages,
        })),
        ...dishes.map((dish) => ({
            changed: dish.updatedAt,
            paths: pathsOfItem(dish, routes.dish, addresses),
            photos: [dish.photo, ...dish.photos],
            titleLanguages: dish.titleLanguages,
        })),
    ];
}

function forXml(address: string): string {
    return new URL(address, environment.SITE_ADDRESS).href.replaceAll(
        '&',
        '&amp;',
    );
}

function entriesOf({
    changed,
    paths,
    photos,
    titleLanguages,
}: Listed): MetadataRoute.Sitemap {
    const images = photos
        .filter((photo) => photo !== null)
        .map((photo) => forXml(photo.address));
    return offeredIn(titleLanguages).map((locale) => ({
        images: [...new Set(images)],
        lastModified: changed,
        url: forXml(addressIn(paths, locale)),
    }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    await connection();
    const [
        menu,
        pages,
        articles,
        topics,
        packagesPage,
        packagesTitleLanguages,
        offersPage,
        offersTitleLanguages,
    ] = await Promise.all([
        readMenu(),
        readOpenPages(),
        readArticles(),
        readTopics(),
        readGlobal('packages-page', PackagesPageFacts),
        readFixedTitleLanguages('packages-page'),
        readGlobal('offers-page', OffersPageFacts),
        readFixedTitleLanguages('offers-page'),
    ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    return [
        ...listedPages(pages),
        listedPackagesPage(packagesPage, menu, packagesTitleLanguages),
        listedOffersPage(offersPage, menu, offersTitleLanguages),
        ...listedArticles(articles),
        ...listedTopics(topics, articles, pages),
        ...listedMenu(menu),
    ]
        .filter(({ paths }) => !isPrivateAddress(paths.nl))
        .flatMap(entriesOf);
}
