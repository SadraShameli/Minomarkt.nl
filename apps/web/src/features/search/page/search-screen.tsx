import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import type { SearchPage } from '@minomarkt/shared/shapes/search';
import { FilterName } from '@minomarkt/shared/values/measuring';
import { DepositMode } from '@minomarkt/shared/values/order';
import { ListGroup } from '@minomarkt/shared/values/search';
import { getTranslations } from 'next-intl/server';
import { after } from 'next/server';

import { DrawingName } from '~/components/drawings/names';
import { List } from '~/components/page/list';
import { ListBar, type ListChoice } from '~/components/page/list-bar';
import { PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { dishesInOrder, listedDishes, MeasureResults } from '~/features/menu';
import {
    readFavourites,
    readSearchCategories,
    readSearchData,
} from '~/features/search/search-data';
import { countSearchWord, searchSite } from '~/features/search/server';
import type { Translator } from '~/lib/i18n/translator';
import { routes } from '~/lib/routes';
import { type ArticleSummary, readArticles } from '~/server/content/articles';
import { readSearchPages } from '~/server/content/search-pages';
import { readMenu, readSettings } from '~/server/shop';
import { cardsOf } from '~/views/parts/article-facts';

import { drawingOfDish, mostDrawn } from './dish-drawing';
import {
    type AskedSearch,
    groupsInOrder,
    kindValue,
    pageOf,
    searchAddress,
    SearchParameter,
} from './search-address';
import { SearchOpening } from './search-opening';
import {
    type FoundResults,
    SearchSection,
    TEXTS_PER_PAGE,
} from './search-section';
import { type SearchNotice, SearchStart } from './search-start';

const MEASURED_KINDS: Readonly<Record<ListGroup, string>> = {
    [ListGroup.Dishes]: 'product',
    [ListGroup.Packages]: 'package',
    [ListGroup.Articles]: 'article',
    [ListGroup.Pages]: 'page',
};

const LIST_IS_PANELS = '[--panel-peek:20px] desktop:[--panel-peek:30px]';

const FIRST_SECTION = 'first';

interface Findings extends Omit<FoundResults, 'articles'> {
    readonly articles: readonly ArticleSummary[];
    readonly menu: Menu;
}

type Counts = Readonly<Record<ListGroup, number>>;

function inFoundOrder<Item>(
    ids: readonly string[],
    items: readonly Item[],
    idOf: (item: Item) => string,
): Item[] {
    const known = new Map(items.map((item) => [idOf(item), item]));
    return ids.flatMap((id) => known.get(id) ?? []);
}

async function readFindings(word: string): Promise<Findings | null> {
    const [found, menu] = await Promise.all([searchSite(word), readMenu()]);
    if (found === null || isProblem(menu)) {
        return null;
    }
    const [articles, pages] = await Promise.all([
        found.articleIds.length === 0 ? [] : readArticles(),
        found.pageIds.length === 0 ? [] : readSearchPages(),
    ]);
    return {
        articles: inFoundOrder(found.articleIds, articles, ({ id }) => id),
        dishes: dishesInOrder(listedDishes(menu), found.dishIds),
        menu,
        packages: inFoundOrder(found.packageIds, menu.packages, ({ id }) => id),
        pages: inFoundOrder<SearchPage>(
            found.pageIds.map((id) => `${ListGroup.Pages}-${id}`),
            pages,
            ({ id }) => id,
        ),
    };
}

function countsOf(findings: Findings): Counts {
    return {
        [ListGroup.Articles]: findings.articles.length,
        [ListGroup.Dishes]: findings.dishes.length,
        [ListGroup.Packages]: findings.packages.length,
        [ListGroup.Pages]: findings.pages.length,
    };
}

function choicesOf(
    groups: readonly ListGroup[],
    counts: Counts,
    { group: chosen, word }: AskedSearch,
    total: number,
    t: Translator<'search'>,
): ListChoice[] {
    return [
        {
            count: total,
            isActive: chosen === null,
            isAvailable: true,
            label: t('all'),
            url: searchAddress({ word }),
            value: '',
        },
        ...groups.map((group) => ({
            count: counts[group],
            isActive: group === chosen,
            isAvailable: true,
            label: t(`groups.${group}`),
            url: searchAddress({ group, word }),
            value: kindValue(group),
        })),
    ];
}

function toneAfter(group: ListGroup, above: PanelTone): PanelTone {
    return group === ListGroup.Dishes || above === PanelTone.Light
        ? PanelTone.White
        : PanelTone.Light;
}

function tonesOf(groups: readonly ListGroup[]): PanelTone[] {
    return groups.reduce<PanelTone[]>(
        (tones, group) => [
            ...tones,
            toneAfter(group, tones.at(-1) ?? PanelTone.Dark),
        ],
        [],
    );
}

function drawingFor(findings: Findings | null, total: number): DrawingName {
    if (findings === null) {
        return DrawingName.DishPizza;
    }
    return total === 0
        ? DrawingName.EmptyPlate
        : mostDrawn(
              findings.dishes.map((dish) =>
                  drawingOfDish(dish, findings.menu.categories),
              ),
          );
}

async function readDepositMode(): Promise<DepositMode> {
    const settings = await readSettings();
    return isProblem(settings)
        ? DepositMode.Off
        : settings.ordering.depositMode;
}

async function Results({
    asked,
    findings,
    groups,
    total,
}: {
    readonly asked: AskedSearch;
    readonly findings: Findings;
    readonly groups: readonly ListGroup[];
    readonly total: number;
}) {
    const { group: chosen, page, word } = asked;
    const { articles, menu } = findings;
    const shown = chosen === null ? groups : [chosen];
    const tones = tonesOf(shown);
    const articlePage = pageOf(
        articles,
        chosen === null ? 1 : page,
        TEXTS_PER_PAGE,
    );
    const [depositMode, t] = await Promise.all([
        readDepositMode(),
        getTranslations('search'),
    ]);
    const cards = shown.includes(ListGroup.Articles)
        ? cardsOf(articlePage.shown)
        : [];
    const found: FoundResults = {
        ...findings,
        articles: { ...articlePage, early: [], late: [], shown: cards },
    };

    return shown.map((group, index) => (
        <SearchSection
            depositMode={depositMode}
            filters={
                index === 0 && groups.length > 1 ? (
                    <ListBar
                        choices={{
                            items: choicesOf(
                                groups,
                                countsOf(findings),
                                asked,
                                total,
                                t,
                            ),
                            label: t('kind'),
                            opensResults: true,
                            parameter: SearchParameter.Kind,
                        }}
                        fields={{ [SearchParameter.Word]: word }}
                        url={routes.search}
                    />
                ) : null
            }
            found={found}
            group={group}
            key={index === 0 ? FIRST_SECTION : group}
            menu={menu}
            page={chosen === null ? 1 : page}
            tone={tones[index] ?? PanelTone.White}
            word={word}
        />
    ));
}

export async function SearchScreen({ asked }: { asked: AskedSearch }) {
    const { word } = asked;
    const [findings, { drawings, list, prices }, t] = await Promise.all([
        word === '' ? null : readFindings(word),
        readSearchData(),
        getTranslations('search'),
    ]);
    const counts = findings && countsOf(findings);
    const groups =
        findings && counts
            ? groupsInOrder(
                  counts,
                  findings.pages.map(({ title }) => title),
                  word,
              )
            : [];
    const total = counts
        ? Object.values(counts).reduce((sum, count) => sum + count, 0)
        : 0;
    const chosen =
        asked.group !== null && groups.includes(asked.group)
            ? asked.group
            : null;
    const isUnanswered = word !== '' && findings === null;
    if (findings && asked.group === null && asked.page === 1) {
        const counted = countSearchWord({ results: total, word });
        after(() => counted);
    }

    const status = () => {
        if (word === '') {
            return t('start');
        }
        if (isUnanswered) {
            return t('noAnswerFor', { word });
        }
        const count = chosen && counts ? counts[chosen] : total;
        return count === 0
            ? t('noneFor', { word })
            : t('countFor', { count, word });
    };
    const notice = (): SearchNotice | null => {
        if (isUnanswered) {
            return {
                text: t('notAnswered.text'),
                title: t('notAnswered.title'),
            };
        }
        return word === '' ? null : { title: t('otherWord') };
    };
    const [favourites, categories, depositMode] =
        total > 0
            ? [[], [], DepositMode.Off]
            : await Promise.all([
                  readFavourites(),
                  readSearchCategories(),
                  readDepositMode(),
              ]);

    return (
        <>
            <MeasureResults
                filters={{
                    [FilterName.SiteType]:
                        chosen === null ? [] : [MEASURED_KINDS[chosen]],
                }}
                results={searchAddress({ ...asked, group: chosen })}
            />
            <List
                className={LIST_IS_PANELS}
                data-slot="panels"
                hasFailed={isUnanswered}
            >
                <PartMessages key={word} parts={['search']}>
                    <SearchOpening
                        drawing={drawingFor(findings, total)}
                        drawings={drawings}
                        list={list}
                        prices={prices}
                        status={status()}
                        word={word}
                    />
                </PartMessages>
                {findings && total > 0 ? (
                    <Results
                        asked={{ ...asked, group: chosen }}
                        findings={findings}
                        groups={groups}
                        total={total}
                    />
                ) : (
                    <SearchStart
                        categories={categories}
                        depositMode={depositMode}
                        favourites={favourites}
                        notice={notice()}
                    />
                )}
            </List>
        </>
    );
}
