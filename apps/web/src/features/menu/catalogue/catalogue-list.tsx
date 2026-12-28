'use client';

import { FilterName, ListName } from '@minomarkt/shared/values/measuring';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { DISHES_ANCHOR } from '~/components/frame/bar-rules';
import { ListResults } from '~/components/page/list';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { ListTitle } from '~/components/page/list-title';
import { Pager } from '~/components/page/pager';
import { Panel } from '~/components/page/panels';
import { DishCard } from '~/features/menu/dish-card';
import { LabelPlace } from '~/features/menu/dish-labels';
import { MeasureResults } from '~/features/menu/measure-lists';
import type { ShownDish } from '~/features/menu/shown-dish';
import { cn } from '~/lib/utils';

import { useCatalogue } from './catalogue-here';
import { showListStart } from './catalogue-wish';
import { CategoryKinds } from './category-list';
import { ChosenFilters } from './chosen-filters';
import { PlainFilters } from './filter-parts';
import { FilterPlace } from './filter-place';
import { LABEL_PLACES } from './selection';

export interface ListedDish {
    readonly category: string | undefined;
    readonly dish: ShownDish;
}

export interface EmptyNotice {
    readonly clearLabel: string;
    readonly text: string;
    readonly title: string;
    readonly url: string;
}

const EARLY_PHOTOS = 4;

export function CatalogueList({ pageWords }: { readonly pageWords: string }) {
    const t = useTranslations('menu.catalogue');
    const {
        base: {
            book: { orderPage },
            depositMode,
        },
        view: { addresses, count, dishes, filters, notice, page, selection },
    } = useCatalogue();
    const shownPage = useRef(page);
    const isEmpty = dishes.length === 0;

    useEffect(() => {
        if (shownPage.current !== page) {
            shownPage.current = page;
            showListStart(true);
        }
    }, [page]);

    return (
        <Panel
            aria-label={t('dishes')}
            className="pt-[calc(var(--radius-panel)+23px)] desktop:pt-[calc(var(--radius-panel)+44px)] min-[1001px]:col-start-1 min-[1001px]:row-start-2 min-[1001px]:ps-(--side-room)"
            id={DISHES_ANCHOR}
        >
            <ListStatus
                className={cn(
                    'mt-0 mb-space-16-18 min-h-0 text-17-19 leading-[1.1] desktop:mt-0 desktop:mb-space-16-18 desktop:text-17-19 min-[1001px]:hidden',
                    isEmpty && 'sr-only',
                )}
                count={count}
                isClearShown={false}
                url={orderPage}
            />
            <CategoryKinds className="mb-[11px] desktop:mb-6" />
            <div className="mb-3 empty:hidden desktop:mb-5">
                <ChosenFilters hasDishes={!isEmpty} />
            </div>
            <ListResults>
                {isEmpty ? (
                    <div data-bar-keeps="">
                        <ListEmpty heading={<h2 />} {...notice} />
                    </div>
                ) : (
                    <ul className="grid grid-cols-2 gap-space-9-10 min-[600px]:grid-cols-3 min-[600px]:gap-space-12-14 min-[1001px]:gap-4 min-[1181px]:grid-cols-4 large-text:grid-cols-1">
                        {dishes.map(({ category, dish }, index) => (
                            <li key={dish.id}>
                                <DishCard
                                    category={category}
                                    depositMode={depositMode}
                                    dish={dish}
                                    heading="h2"
                                    isEarly={index < EARLY_PHOTOS}
                                    isFirst={index === 0}
                                    listName={ListName.Catalogue}
                                    place={LabelPlace.OrderPage}
                                />
                            </li>
                        ))}
                    </ul>
                )}
                <Pager
                    addresses={addresses}
                    current={page}
                    label={t('pages')}
                />
            </ListResults>
            <FilterPlace
                count={isEmpty ? count : t('show', { results: count })}
                filters={filters}
            />
            <PlainFilters filters={filters} />
            <ListTitle page={page} words={pageWords} />
            <MeasureResults
                filters={{
                    [FilterName.ProductCategory]: selection.categories,
                    [FilterName.ProductIngredients]: selection.ingredients,
                    [FilterName.ProductLabels]: selection.labels.map(
                        (label) => LABEL_PLACES[label].address,
                    ),
                }}
                results={dishes.map(({ dish }) => dish.id).join(',')}
            />
        </Panel>
    );
}
