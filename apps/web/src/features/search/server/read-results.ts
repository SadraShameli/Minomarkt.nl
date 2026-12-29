import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SearchPage } from '@minomarkt/shared/shapes/search';
import { ListGroup } from '@minomarkt/shared/values/search';
import { after } from 'next/server';

import { DrawingName } from '~/components/drawings/names';
import {
    dishesInOrder,
    listedDishes,
    packageCardFacts,
    ShownDish,
} from '~/features/menu';
import { drawingOfDish, mostDrawn } from '~/features/search/page/dish-drawing';
import { countOf } from '~/features/search/page/search-address';
import type { SearchResults } from '~/features/search/search-results';
import { readArticles } from '~/server/content/articles';
import { readSearchPages } from '~/server/content/search-pages';
import { countSearchWord, readMenu } from '~/server/shop';
import { cardsOf } from '~/views/parts/article-facts';

import { searchSite } from './search-site';

const EXCERPT_WORDS = 24;

function excerptOf({ summary, text }: SearchPage): string {
    if (summary !== '') {
        return summary;
    }
    const words = text.split(/\s+/).filter(Boolean);
    const start = words.slice(0, EXCERPT_WORDS).join(' ');
    return words.length > EXCERPT_WORDS ? `${start}…` : start;
}

function inFoundOrder<Item>(
    ids: readonly string[],
    items: readonly Item[],
    idOf: (item: Item) => string,
): Item[] {
    const known = new Map(items.map((item) => [idOf(item), item]));
    return ids.flatMap((id) => known.get(id) ?? []);
}

export async function readSearchResults(
    word: string,
): Promise<SearchResults | null> {
    const [found, menu] = await Promise.all([searchSite(word), readMenu()]);
    if (found === null || isProblem(menu)) {
        return null;
    }
    const [articles, pages] = await Promise.all([
        found.articleIds.length === 0 ? [] : readArticles(),
        found.pageIds.length === 0 ? [] : readSearchPages(),
    ]);
    const dishes = dishesInOrder(listedDishes(menu), found.dishIds);
    const results: SearchResults = {
        articles: cardsOf(
            inFoundOrder(found.articleIds, articles, ({ id }) => id),
        ).map(
            ({ address, date, id, photo, readingMinutes, summary, title }) => ({
                address,
                date,
                id,
                photo,
                readingMinutes,
                summary,
                title,
            }),
        ),
        dishes: dishes.map((dish) => ({
            category: menu.categories.find(({ id }) =>
                dish.categoryIds.includes(id),
            )?.name,
            dish: ShownDish.parse(dish),
        })),
        drawing: DrawingName.EmptyPlate,
        packages: inFoundOrder(
            found.packageIds,
            menu.packages,
            ({ id }) => id,
        ).map((offered) => packageCardFacts(offered, menu.dishes)),
        pages: inFoundOrder(
            found.pageIds.map((id) => `${ListGroup.Pages}-${id}`),
            pages,
            ({ id }) => id,
        ).map((page) => ({
            address: page.address,
            excerpt: excerptOf(page),
            id: page.id,
            title: page.title,
        })),
    };
    return {
        ...results,
        drawing:
            countOf(results) === 0
                ? DrawingName.EmptyPlate
                : mostDrawn(
                      dishes.map((dish) =>
                          drawingOfDish(dish, menu.categories),
                      ),
                  ),
    };
}

export function countAfterwards(word: string, results: SearchResults): void {
    const counted = countSearchWord({ results: countOf(results), word });
    after(() => counted);
}
