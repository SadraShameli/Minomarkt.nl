import type { Dish, Menu, Package } from '@minomarkt/shared/shapes/catalogue';
import type { SearchPage } from '@minomarkt/shared/shapes/search';
import { ListName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { ListGroup } from '@minomarkt/shared/values/search';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { ListResults } from '~/components/page/list';
import { Pager } from '~/components/page/pager';
import { Panel, type PanelTone } from '~/components/page/panels';
import { DishCard, PackageRow, RowTitle, ShownDish } from '~/features/menu';
import { inSentence } from '~/lib/in-sentence';
import { cn } from '~/lib/utils';
import {
    type ArticleCardFacts,
    ArticleCards,
} from '~/views/parts/article-card';

import { pageOf, type ResultPage, searchAddress } from './search-address';
import { SearchPages } from './search-pages';

const DISHES_PER_PAGE = 15;
export const TEXTS_PER_PAGE = 6;

const EARLY = 'max-[1001px]:hidden min-[1241px]:hidden';
const LATE = 'min-[1001px]:max-[1241px]:hidden';

export interface FoundResults {
    readonly articles: ResultPage<ArticleCardFacts>;
    readonly dishes: readonly Dish[];
    readonly packages: readonly Package[];
    readonly pages: readonly SearchPage[];
}

interface SearchSectionProps {
    readonly depositMode: DepositMode;
    readonly filters: ReactNode;
    readonly found: FoundResults;
    readonly group: ListGroup;
    readonly menu: Menu;
    readonly page: number;
    readonly tone: PanelTone;
    readonly word: string;
}

interface Contents {
    readonly body: ReactNode;
    readonly hasOwnTitle?: boolean;
    readonly page: number;
    readonly pages: number;
}

function DishTiles({
    categories,
    depositMode,
    dishes: { early, late, shown },
}: {
    readonly categories: Menu['categories'];
    readonly depositMode: DepositMode;
    readonly dishes: ResultPage<Dish>;
}) {
    return (
        <ul className="grid grid-cols-1 gap-[11px] desktop:grid-cols-3 desktop:gap-4 min-[1001px]:grid-cols-4 min-[1241px]:grid-cols-5">
            {[...early, ...shown].map((dish) => (
                <li
                    className={cn(
                        'min-w-0',
                        early.includes(dish) && EARLY,
                        late.includes(dish) && LATE,
                    )}
                    key={dish.id}
                >
                    <DishCard
                        category={
                            categories.find(({ id }) =>
                                dish.categoryIds.includes(id),
                            )?.name
                        }
                        depositMode={depositMode}
                        dish={ShownDish.parse(dish)}
                        listName={ListName.SearchResults}
                    />
                </li>
            ))}
        </ul>
    );
}

function contentsOf({
    depositMode,
    found,
    group,
    menu,
    page,
    title,
}: SearchSectionProps & { readonly title: string }): Contents {
    switch (group) {
        case ListGroup.Dishes: {
            const dishes = pageOf(found.dishes, page, DISHES_PER_PAGE);
            return {
                ...dishes,
                body: (
                    <DishTiles
                        categories={menu.categories}
                        depositMode={depositMode}
                        dishes={dishes}
                    />
                ),
            };
        }
        case ListGroup.Packages: {
            return {
                body: (
                    <PackageRow
                        dishes={menu.dishes}
                        packages={found.packages}
                        title={title}
                    />
                ),
                hasOwnTitle: true,
                page: 1,
                pages: 1,
            };
        }
        case ListGroup.Articles: {
            return {
                ...found.articles,
                body: <ArticleCards articles={found.articles.shown} />,
            };
        }
        case ListGroup.Pages: {
            const pages = pageOf(found.pages, page, TEXTS_PER_PAGE);
            return { ...pages, body: <SearchPages pages={pages.shown} /> };
        }
    }
}

export function SearchSection(props: SearchSectionProps) {
    const { filters, group, tone, word } = props;
    const locale = useLocale();
    const t = useTranslations('search');
    const title = t(`groups.${group}`);
    const {
        body,
        hasOwnTitle = false,
        page,
        pages,
    } = contentsOf({ ...props, title });

    return (
        <Panel aria-label={hasOwnTitle ? undefined : title} tone={tone}>
            {filters !== null && (
                <div className="mb-5 desktop:mb-10">{filters}</div>
            )}
            {!hasOwnTitle && (
                <div
                    className="mb-5 scroll-mt-[98px] desktop:mb-8 desktop:scroll-mt-31"
                    data-slot="list-start"
                >
                    <RowTitle>{title}</RowTitle>
                </div>
            )}
            <ListResults>{body}</ListResults>
            <Pager
                addresses={Array.from({ length: pages }, (_, index) =>
                    searchAddress({ group, page: index + 1, word }),
                )}
                current={page}
                label={t('pager', { title: inSentence(title, locale) })}
            />
        </Panel>
    );
}
