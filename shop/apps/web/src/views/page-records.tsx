import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Thing } from 'schema-dts';

import { questionsOf } from '~/blocks/accordion/questions-of';
import { menuSettings } from '~/blocks/menu-book/menu-settings';
import { menuBookOf } from '~/blocks/menu-book/sections';
import { LinkKind } from '~/content/fields/link';
import {
    aboutPageNode,
    articleNode,
    breadcrumbNode,
    cateringNode,
    contactPageNode,
    listNode,
    menuNode,
    organizationNode,
    pageTitle,
    questionsNode,
    restaurantNode,
    type ShopFacts,
    storeNode,
    StructuredData,
    textDescription,
    websiteNode,
} from '~/features/findability';
import { listedDishes } from '~/features/menu';
import { cardCategories } from '~/features/menu/card';
import { sliceOf } from '~/features/menu/catalogue/filter-dishes';
import {
    askedPage,
    CatalogueParameter,
} from '~/features/menu/catalogue/selection';
import {
    type ArticleView,
    type ContentBlock,
    type OpenPage,
    readPage,
    readPageLinks,
    readSite,
} from '~/server/content';
import { addressOf } from '~/server/content-address';
import { plainText } from '~/server/content-view';
import { readMenu, readSettings, readStatus } from '~/server/shop';

import { blocksOnPage } from './anchors';
import { ShopItemIds } from './parts/block-values';
import { firstBlock } from './parts/page-blocks';
import { pageWords } from './parts/page-words';
import { readArticleBreadcrumb, readPageBreadcrumb } from './parts/read-trail';
import { shopFactsOf } from './parts/shop-facts';
import { pickView, ViewName } from './pick-view';
import type { PageContent, SearchParams } from './types';

const QUESTIONS = 'accordion';
const ORDER_LIST = 'product-overview';

const BLOCKS_WITHOUT_RECORDS: readonly string[] = [
    'account-dashboard',
    'cart',
    'checkout',
    'menu-board',
];

const FILTERS = Object.values(CatalogueParameter).filter(
    (name) => name !== CatalogueParameter.Page,
);

async function readShopFacts(): Promise<ShopFacts | null> {
    const [links, settings, site, status] = await Promise.all([
        readPageLinks(),
        readSettings(),
        readSite(),
        readStatus(),
    ]);
    return isProblem(settings) || isProblem(status)
        ? null
        : shopFactsOf({ links, settings, site, status });
}

async function readQuestionsNode(page: Pick<PageContent, 'blocks' | 'text'>) {
    const lists = await Promise.all(
        blocksOnPage(page)
            .filter(({ blockType }) => blockType === QUESTIONS)
            .map(questionsOf),
    );
    const answers = new Map(
        lists
            .flat()
            .map(({ answer, question }) => [question, plainText(answer.root)]),
    );
    return questionsNode(
        [...answers].map(([question, answer]) => ({ answer, question })),
    );
}

async function menuNodes(
    book: ContentBlock,
    shop: ShopFacts,
): Promise<Thing[]> {
    const menu = await readMenu();
    const node = isProblem(menu)
        ? null
        : menuNode(cardCategories(menu, menuSettings(book)), menu, shop);
    return node === null
        ? [restaurantNode(shop)]
        : [restaurantNode(shop, node['@id']), node];
}

async function orderNodes(
    { address }: OpenPage,
    list: ContentBlock,
    searchParams: SearchParams,
    shop: ShopFacts,
): Promise<Thing[]> {
    const [asked, menu] = await Promise.all([searchParams, readMenu()]);
    const isFiltered = Object.keys(asked).some((name) =>
        FILTERS.some((filter) => name.startsWith(filter)),
    );
    if (isFiltered || isProblem(menu)) {
        return [restaurantNode(shop)];
    }
    const { dishes } = sliceOf(
        listedDishes(menu, ShopItemIds.parse(list.firstCategories)),
        askedPage(asked),
    );
    const shown = dishes.map((dish) => ({
        address: addressOf(LinkKind.Dish, dish.address),
        name: dish.name,
    }));
    return [restaurantNode(shop), listNode(address, shown, shop)];
}

async function informationOf(page: OpenPage) {
    const { address, madeAt, photo, searchDescription, title, updatedAt } =
        page;
    return {
        address,
        changedAt: updatedAt,
        description: textDescription({
            searchDescription,
            summary: '',
            text: pageWords(page),
        }),
        headline: pageTitle({ name: title, searchTitle: page.searchTitle }),
        madeAt: madeAt ?? null,
        name: title,
        photo: photo ?? (await readSite()).socialPhoto,
    };
}

async function ownNodes(
    page: OpenPage,
    searchParams: SearchParams,
    shop: ShopFacts,
): Promise<Thing[]> {
    const { address, photo, title } = page;
    const information = await informationOf(page);
    const { description } = information;
    switch (pickView(page, await readPageLinks())) {
        case ViewName.About:
            return [restaurantNode(shop), aboutPageNode(information, shop)];
        case ViewName.Catering:
            return [
                restaurantNode(shop),
                cateringNode(shop, { address, description, title }),
            ];
        case ViewName.Contact:
            return [restaurantNode(shop), contactPageNode(information, shop)];
        case ViewName.Store:
            return [storeNode(shop, { address, description, photo, title })];
        default: {
            const list = firstBlock(page.blocks, ORDER_LIST);
            if (list !== null) {
                return orderNodes(page, list, searchParams, shop);
            }
            const book = menuBookOf(page);
            return book === null
                ? [restaurantNode(shop)]
                : menuNodes(book, shop);
        }
    }
}

export async function PageRecords({
    address,
    searchParams,
}: {
    readonly address: string;
    readonly searchParams: SearchParams;
}) {
    const page = await readPage(address);
    if (
        page === null ||
        page.needsPassword ||
        page.blocks.some(({ blockType }) =>
            BLOCKS_WITHOUT_RECORDS.includes(blockType),
        )
    ) {
        return null;
    }
    const shop = await readShopFacts();
    if (shop === null) {
        return null;
    }
    const isLegal = pickView(page, await readPageLinks()) === ViewName.Legal;
    const [own, questions, breadcrumb] = await Promise.all([
        ownNodes(page, searchParams, shop),
        isLegal ? null : readQuestionsNode(page),
        readPageBreadcrumb(page),
    ]);

    return (
        <StructuredData
            address={address}
            nodes={[
                organizationNode(shop),
                websiteNode(shop),
                ...own,
                questions,
                breadcrumbNode(breadcrumb, shop.siteAddress),
            ]}
        />
    );
}

export async function ArticleRecords({
    article,
}: {
    readonly article: ArticleView;
}) {
    const shop = await readShopFacts();
    if (shop === null) {
        return null;
    }
    const [questions, breadcrumb] = await Promise.all([
        readQuestionsNode({ blocks: [], text: article.text }),
        readArticleBreadcrumb(article),
    ]);

    return (
        <StructuredData
            address={article.address}
            nodes={[
                organizationNode(shop),
                websiteNode(shop),
                articleNode(article, shop),
                questions,
                breadcrumbNode(breadcrumb, shop.siteAddress),
            ]}
        />
    );
}
