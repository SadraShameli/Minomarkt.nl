'use client';

import { FilterName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { ListGroup } from '@minomarkt/shared/values/search';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from 'react';

import { DrawingName } from '~/components/drawings/names';
import { AddressHere } from '~/components/page/address-here';
import { List } from '~/components/page/list';
import { ListBar, type ListChoice } from '~/components/page/list-bar';
import { PAGE_IN_WORDS } from '~/components/page/page-in-words';
import { PanelTone } from '~/components/page/panels';
import { MeasureResults, MenuNowPlace } from '~/features/menu';
import type { SearchResults } from '~/features/search/search-results';
import { searchResults } from '~/features/search/search-results-query';
import { useRouter } from '~/lib/i18n/navigation';
import { parametersOf } from '~/lib/list-question';
import { routes } from '~/lib/routes';

import { loadSearchSection, SearchSection } from './on-demand';
import {
    type AskedSearch,
    askedSearch,
    countOf,
    groupsInOrder,
    kindValue,
    searchAddress,
    SearchParameter,
} from './search-address';
import { NoticePlace, type SearchNotice } from './search-notice';
import { SearchOpening } from './search-opening';

type Counts = Readonly<Record<ListGroup, number>>;

interface SearchHereProps extends Pick<
    ComponentProps<typeof SearchOpening>,
    'drawings' | 'list' | 'prices'
> {
    readonly children: ReactNode;
    readonly depositMode: DepositMode;
    readonly search: string;
    readonly titleWords: string;
}

const MEASURED_KINDS: Readonly<Record<ListGroup, string>> = {
    [ListGroup.Dishes]: 'product',
    [ListGroup.Packages]: 'package',
    [ListGroup.Articles]: 'article',
    [ListGroup.Pages]: 'page',
};

const LIST_IS_PANELS = '[--panel-peek:20px] desktop:[--panel-peek:30px]';
const FIRST_SECTION = 'first';

function countsOf(results: SearchResults): Counts {
    return {
        [ListGroup.Articles]: results.articles.length,
        [ListGroup.Dishes]: results.dishes.length,
        [ListGroup.Packages]: results.packages.length,
        [ListGroup.Pages]: results.pages.length,
    };
}

function tonesOf(groups: readonly ListGroup[]): PanelTone[] {
    return groups.reduce<PanelTone[]>((tones, group) => {
        const isWhite =
            group === ListGroup.Dishes || tones.at(-1) === PanelTone.Light;
        return [...tones, isWhite ? PanelTone.White : PanelTone.Light];
    }, []);
}

function useAskedSearch(firstSearch: string, hasStart: boolean) {
    const locale = useLocale();
    const router = useRouter();
    const [search, setSearch] = useState(firstSearch);
    const asked = askedSearch(parametersOf(search));
    const { data, isError } = useQuery({
        ...searchResults(asked.word, locale, loadSearchSection),
        enabled: asked.word !== '',
    });
    const hasNothing =
        asked.word === '' || (data !== undefined && countOf(data) === 0);
    const needsPage = hasNothing && !hasStart;
    const isAnswered = !needsPage && (asked.word === '' || data !== undefined);
    const address = searchAddress(asked);

    useEffect(() => {
        if (needsPage) {
            router.replace(address, { scroll: false });
        }
    }, [address, needsPage, router]);

    const [last, setLast] = useState({ asked, results: data });
    const isKnown =
        last.results === data &&
        searchAddress(last.asked) === searchAddress(asked);
    if (isAnswered && !isKnown) {
        setLast({ asked, results: data });
    }
    const hasNoFirst = last.results === undefined && last.asked.word !== '';

    return {
        ...(isAnswered || isError || hasNoFirst
            ? { asked, results: data }
            : last),
        hasFailed: !isAnswered && isError,
        setSearch,
        waitsFor: isAnswered || isError ? null : address,
    };
}

function useTitleOf(word: string, titleWords: string): void {
    const shown = useRef(word);

    useEffect(() => {
        if (shown.current !== word) {
            shown.current = word;
            document.title = titleWords.replace(PAGE_IN_WORDS, word);
        }
    }, [titleWords, word]);
}

function KindFilter({
    asked: { group: chosen, word },
    counts,
    groups,
    total,
}: {
    readonly asked: AskedSearch;
    readonly counts: Counts;
    readonly groups: readonly ListGroup[];
    readonly total: number;
}) {
    const t = useTranslations('search');
    const items: ListChoice[] = [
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

    return (
        <ListBar
            choices={{
                items,
                label: t('kind'),
                opensResults: true,
                parameter: SearchParameter.Kind,
            }}
            fields={{ [SearchParameter.Word]: word }}
            url={routes.search}
        />
    );
}

export function SearchHere({
    children,
    depositMode,
    drawings,
    list,
    prices,
    search,
    titleWords,
}: SearchHereProps) {
    const t = useTranslations('search');
    const { asked, hasFailed, results, setSearch, waitsFor } = useAskedSearch(
        search,
        children !== null,
    );
    const { page, word } = asked;
    useTitleOf(word, titleWords);
    const counts = results && countsOf(results);
    const total = results ? countOf(results) : 0;
    const groups =
        results && counts
            ? groupsInOrder(
                  counts,
                  results.pages.map(({ title }) => title),
                  word,
              )
            : [];
    const chosen =
        asked.group !== null && groups.includes(asked.group)
            ? asked.group
            : null;
    const isUnanswered = word !== '' && results === undefined;
    const shown = chosen === null ? groups : [chosen];
    const tones = tonesOf(shown);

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

    return (
        <>
            <AddressHere onRead={setSearch} />
            <MeasureResults
                filters={{
                    [FilterName.SiteType]:
                        chosen === null ? [] : [MEASURED_KINDS[chosen]],
                }}
                results={searchAddress({ ...asked, group: chosen })}
            />
            <List
                answeredHere={{ waitsFor }}
                className={LIST_IS_PANELS}
                data-slot="panels"
                hasFailed={hasFailed || isUnanswered}
            >
                <MenuNowPlace>
                    <SearchOpening
                        drawing={results?.drawing ?? DrawingName.DishPizza}
                        drawings={drawings}
                        key={word}
                        list={list}
                        prices={prices}
                        status={status()}
                        word={word}
                    />
                    {results && counts && total > 0 ? (
                        shown.map((group, index) => (
                            <SearchSection
                                depositMode={depositMode}
                                filters={
                                    index === 0 && groups.length > 1 ? (
                                        <KindFilter
                                            asked={{ ...asked, group: chosen }}
                                            counts={counts}
                                            groups={groups}
                                            total={total}
                                        />
                                    ) : null
                                }
                                found={results}
                                group={group}
                                key={index === 0 ? FIRST_SECTION : group}
                                page={chosen === null ? 1 : page}
                                tone={tones[index] ?? PanelTone.White}
                                word={word}
                            />
                        ))
                    ) : (
                        <NoticePlace value={notice()}>{children}</NoticePlace>
                    )}
                </MenuNowPlace>
            </List>
        </>
    );
}
