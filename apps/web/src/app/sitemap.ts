import { localizedPath } from '@minomarkt/shared/locale-path';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import { ShopItemKind } from '~/content/fields/shop-items';
import { environment } from '~/environment';
import { offeredIn } from '~/features/findability/in-language';
import { hasOwnHead } from '~/features/findability/own-head';
import { isPrivateAddress } from '~/features/measuring/private-address';
import { mayBeFound } from '~/features/search/content/page-records';
import { routes } from '~/lib/routes';
import { addressOf } from '~/server/content-address';
import {
    type ArticleSummary,
    readArticles,
    readTopics,
    type TopicView,
} from '~/server/content/articles';
import { type OpenPage, readPage, readPages } from '~/server/content/pages';
import { readGlobal } from '~/server/content/site';
import { readPackagesTitleLanguages } from '~/server/content/title-languages';
import { readMenu } from '~/server/shop';
import { articlesAddress } from '~/views/knowledge-base/list-address';

const MENU_BOARD = 'menu-board';
const KNOWLEDGE_BASE = 'knowledge-base';

const PackagesPageFacts = z.object({
    photoOfPackage: z.string().nullable(),
    updatedAt: z.string().nullable(),
});

type PackagesPageFacts = z.infer<typeof PackagesPageFacts>;

interface Listed {
    readonly address: string;
    readonly changed: string | undefined;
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
        .map(
            ({ address, blocks, photo, text, titleLanguages, updatedAt }) => ({
                address,
                changed: updatedAt,
                photos: photosIn([photo, blocks, text]),
                titleLanguages,
            }),
        );
}

function listedArticles(articles: readonly ArticleSummary[]): Listed[] {
    return articles
        .filter(({ isOutOfGoogle }) => !isOutOfGoogle)
        .map(({ address, photo, titleLanguages, updatedAt }) => ({
            address,
            changed: updatedAt,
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
                          address: articlesAddress(list.address, {
                              topic: address,
                          }),
                          changed: newestOf(
                              within.map(({ updatedAt }) => updatedAt),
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
        address: routes.packages,
        changed: newestOf([
            updatedAt,
            ...packages.map((onePackage) => onePackage.updatedAt),
        ]),
        photos: [pictured?.squarePhoto ?? pictured?.photo ?? null],
        titleLanguages,
    };
}

function listedTags(dishes: Menu['dishes']): Listed[] {
    const tags = new Map(
        dishes.flatMap(({ tags: own }) =>
            own.map((tag) => [tag.address, tag] as const),
        ),
    );
    return [...tags.values()].map((tag) => ({
        address: addressOf(ShopItemKind.Tag, tag.address),
        changed: newestOf(
            dishes
                .filter((dish) =>
                    dish.tags.some(({ address }) => address === tag.address),
                )
                .map(({ updatedAt }) => updatedAt),
        ),
        photos: [],
        titleLanguages: tag.titleLanguages,
    }));
}

function listedMenu({ categories, dishes, packages }: Menu): Listed[] {
    return [
        ...categories.map(({ address, photo, titleLanguages, updatedAt }) => ({
            address: addressOf(LinkKind.Category, address),
            changed: updatedAt,
            photos: [photo],
            titleLanguages,
        })),
        ...listedTags(dishes),
        ...packages.map((shownPackage) => ({
            address: addressOf(LinkKind.Package, shownPackage.address),
            changed: shownPackage.updatedAt,
            photos: [shownPackage.photo, shownPackage.squarePhoto],
            titleLanguages: shownPackage.titleLanguages,
        })),
        ...dishes.map((dish) => ({
            address: addressOf(LinkKind.Dish, dish.address),
            changed: dish.updatedAt,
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
    address,
    changed,
    photos,
    titleLanguages,
}: Listed): MetadataRoute.Sitemap {
    const images = photos
        .filter((photo) => photo !== null)
        .map((photo) => forXml(photo.address));
    return offeredIn(titleLanguages).map((locale) => ({
        images: [...new Set(images)],
        lastModified: changed,
        url: forXml(localizedPath(address, locale)),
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
    ] = await Promise.all([
        readMenu(),
        readOpenPages(),
        readArticles(),
        readTopics(),
        readGlobal('packages-page', PackagesPageFacts),
        readPackagesTitleLanguages(),
    ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    return [
        ...listedPages(pages),
        listedPackagesPage(packagesPage, menu, packagesTitleLanguages),
        ...listedArticles(articles),
        ...listedTopics(topics, articles, pages),
        ...listedMenu(menu),
    ]
        .filter(({ address }) => !isPrivateAddress(address))
        .flatMap(entriesOf);
}
