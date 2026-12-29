import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';
import type { Thing } from 'schema-dts';

import { questionsOf } from '~/blocks/accordion/questions-of';
import { menuSettings } from '~/blocks/menu-book/menu-settings';
import { menuBookOf } from '~/blocks/menu-book/sections';
import { PageBlock } from '~/content/utilities/screen-blocks';
import {
    aboutPageNode,
    articleNode,
    breadcrumbNode,
    cateringNode,
    contactPageNode,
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
import { cardCategories } from '~/features/menu/card';
import { plainText } from '~/server/content-parts';
import type { ContentBlock, ContentValues } from '~/server/content-view';
import type { ArticleView } from '~/server/content/article';
import { isStorePage, readPageLinks } from '~/server/content/page-links';
import { type OpenPage, readPage } from '~/server/content/pages';
import { readSite } from '~/server/content/site';
import { readMenu } from '~/server/shop';

import { blocksOnPage } from './anchors';
import { firstBlock, shownPart } from './parts/page-blocks';
import { wordsOf } from './parts/page-words';
import { readShopFacts } from './parts/read-shop-facts';
import { readArticleBreadcrumb, readPageBreadcrumb } from './parts/read-trail';
import { pickView, ViewName } from './pick-view';
import type { PageContent } from './types';

const QUESTIONS = 'accordion';
const ORDER_LIST = 'product-overview';

const BLOCKS_WITHOUT_RECORDS: ReadonlySet<string> = new Set([
    'account-dashboard',
    'cart',
    'checkout',
    'menu-board',
]);

function questionPartsOf(block: ContentBlock): ContentValues[] {
    switch (block.blockType) {
        case QUESTIONS: {
            return [block];
        }
        case PageBlock.Catering:
        case PageBlock.Contact: {
            const part = shownPart(block.questions);
            return part === null ? [] : [part];
        }
        default: {
            return [];
        }
    }
}

async function readQuestionsNode(page: Pick<PageContent, 'blocks' | 'text'>) {
    const lists = await Promise.all(
        blocksOnPage(page).flatMap(questionPartsOf).map(questionsOf),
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
        : menuNode(
              cardCategories(menu, menuSettings(book), await getLocale()),
              menu,
              shop,
          );
    return node === null
        ? [restaurantNode(shop)]
        : [restaurantNode(shop, node['@id']), node];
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
            text: wordsOf(page),
        }),
        headline: pageTitle({ name: title, searchTitle: page.searchTitle }),
        madeAt: madeAt ?? null,
        name: title,
        photo: photo ?? (await readSite()).socialPhoto,
    };
}

async function ownNodes(page: OpenPage, shop: ShopFacts): Promise<Thing[]> {
    const { address, photo, title } = page;
    const [information, links] = await Promise.all([
        informationOf(page),
        readPageLinks(),
    ]);
    const { description } = information;
    switch (pickView(page, links)) {
        case ViewName.About: {
            return [restaurantNode(shop), aboutPageNode(information, shop)];
        }
        case ViewName.Catering: {
            return [
                restaurantNode(shop),
                cateringNode(shop, { address, description, title }),
            ];
        }
        case ViewName.Contact: {
            return [restaurantNode(shop), contactPageNode(information, shop)];
        }
        case ViewName.Store: {
            return [storeNode(shop, { description, photo })];
        }
        default: {
            if (isStorePage(page.id, links)) {
                return [storeNode(shop)];
            }
            const book = menuBookOf(page);
            return book === null
                ? [restaurantNode(shop)]
                : menuNodes(book, shop);
        }
    }
}

export async function PageRecords({ address }: { readonly address: string }) {
    const page = await readPage(address);
    if (
        page === null ||
        page.needsPassword ||
        page.blocks.some(({ blockType }) =>
            BLOCKS_WITHOUT_RECORDS.has(blockType),
        )
    ) {
        return null;
    }
    const shop = await readShopFacts();
    if (shop === null) {
        return null;
    }
    const isLegal = pickView(page, await readPageLinks()) === ViewName.Legal;
    const hasOwnRecords = firstBlock(page.blocks, ORDER_LIST) !== null;
    const [own, questions, breadcrumb] = await Promise.all([
        hasOwnRecords ? [] : ownNodes(page, shop),
        isLegal ? null : readQuestionsNode(page),
        hasOwnRecords ? null : readPageBreadcrumb(page),
    ]);

    return (
        <StructuredData
            address={address}
            nodes={[
                organizationNode(shop),
                websiteNode(shop),
                ...own,
                questions,
                breadcrumb && breadcrumbNode(breadcrumb, shop),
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
                breadcrumbNode(breadcrumb, shop),
            ]}
        />
    );
}
