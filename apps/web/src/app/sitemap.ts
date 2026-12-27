import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import * as z from 'zod';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import { LinkKind } from '~/content/fields/link';
import { ShopItemKind } from '~/content/fields/shop-items';
import { environment } from '~/environment';
import { hasOwnHead } from '~/features/findability/own-head';
import { isPrivateAddress } from '~/features/measuring/private-address';
import { mayBeFound } from '~/features/search/content/page-records';
import { addressOf } from '~/server/content-address';
import {
    type ArticleSummary,
    readArticles,
    readTopics,
    type TopicView,
} from '~/server/content/articles';
import { type OpenPage, readPage, readPages } from '~/server/content/pages';
import { readGlobal } from '~/server/content/site';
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
        .map(({ address, blocks, photo, text, updatedAt }) => ({
            address,
            changed: updatedAt,
            photos: photosIn([photo, blocks, text]),
        }));
}

function listedArticles(articles: readonly ArticleSummary[]): Listed[] {
    return articles
        .filter(({ isOutOfGoogle }) => !isOutOfGoogle)
        .map(({ address, photo, updatedAt }) => ({
            address,
            changed: updatedAt,
            photos: [photo],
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
        .flatMap(({ address, id }) => {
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
                      },
                  ];
        });
}

function listedPackagesPage(
    { photoOfPackage, updatedAt }: PackagesPageFacts,
    { packages }: Menu,
): Listed {
    const pictured = packages.find(({ id }) => id === photoOfPackage);
    return {
        address: PACKAGES_PAGE,
        changed: newestOf([
            updatedAt,
            ...packages.map((onePackage) => onePackage.updatedAt),
        ]),
        photos: [pictured?.squarePhoto ?? pictured?.photo ?? null],
    };
}

function listedTags(dishes: Menu['dishes']): Listed[] {
    const addresses = new Set(
        dishes.flatMap(({ tags }) => tags.map(({ address }) => address)),
    );
    return [...addresses].map((tag) => ({
        address: addressOf(ShopItemKind.Tag, tag),
        changed: newestOf(
            dishes
                .filter(({ tags }) =>
                    tags.some(({ address }) => address === tag),
                )
                .map(({ updatedAt }) => updatedAt),
        ),
        photos: [],
    }));
}

function listedMenu({ categories, dishes, packages }: Menu): Listed[] {
    return [
        ...categories.map(({ address, photo, updatedAt }) => ({
            address: addressOf(LinkKind.Category, address),
            changed: updatedAt,
            photos: [photo],
        })),
        ...listedTags(dishes),
        ...packages.map(({ address, photo, squarePhoto, updatedAt }) => ({
            address: addressOf(LinkKind.Package, address),
            changed: updatedAt,
            photos: [photo, squarePhoto],
        })),
        ...dishes.map(({ address, photo, photos, updatedAt }) => ({
            address: addressOf(LinkKind.Dish, address),
            changed: updatedAt,
            photos: [photo, ...photos],
        })),
    ];
}

function forXml(address: string): string {
    return new URL(address, environment.SITE_ADDRESS).href.replaceAll(
        '&',
        '&amp;',
    );
}

function entryOf({
    address,
    changed,
    photos,
}: Listed): MetadataRoute.Sitemap[number] {
    const images = photos
        .filter((photo) => photo !== null)
        .map((photo) => forXml(photo.address));
    return {
        images: [...new Set(images)],
        lastModified: changed,
        url: forXml(address),
    };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    await connection();
    const [menu, pages, articles, topics, packagesPage] = await Promise.all([
        readMenu(),
        readOpenPages(),
        readArticles(),
        readTopics(),
        readGlobal('packages-page', PackagesPageFacts),
    ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    return [
        ...listedPages(pages),
        listedPackagesPage(packagesPage, menu),
        ...listedArticles(articles),
        ...listedTopics(topics, articles, pages),
        ...listedMenu(menu),
    ]
        .filter(({ address }) => !isPrivateAddress(address))
        .map(entryOf);
}
