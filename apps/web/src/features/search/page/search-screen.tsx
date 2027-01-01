import { isProblem } from '@minomarkt/shared/shapes/answers';
import { DepositMode } from '@minomarkt/shared/values/order';
import { getLocale } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import { PAGE_IN_WORDS } from '~/components/page/page-in-words';
import { PartMessages } from '~/components/part-messages';
import { searchPageTitle } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import {
    readDishDrawings,
    readFavourites,
    readSearchCategories,
    readSearchData,
} from '~/features/search/search-data';
import { countAfterwards, readSearchResults } from '~/features/search/server';
import { searchOf } from '~/lib/list-question';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
import { readSettings } from '~/server/shop';

import { type AskedSearch, askedSearch, countOf } from './search-address';
import { SearchHere } from './search-here';
import { SearchStart } from './search-start';

async function readDepositMode(): Promise<DepositMode> {
    const settings = await readSettings();
    return isProblem(settings)
        ? DepositMode.Off
        : settings.ordering.depositMode;
}

async function Start({ depositMode }: { readonly depositMode: DepositMode }) {
    const [favourites, categories] = await Promise.all([
        readFavourites(),
        readSearchCategories(),
    ]);
    return (
        <SearchStart
            categories={categories}
            depositMode={depositMode}
            favourites={favourites}
        />
    );
}

async function readAnswer({ group, page, word }: AskedSearch) {
    const results = await readSearchResults(word);
    if (results !== null && group === null && page === 1) {
        countAfterwards(word, results);
    }
    return results;
}

export async function SearchScreen({
    searchParams,
}: {
    readonly searchParams: Promise<SearchParams>;
}) {
    const parameters = await searchParams;
    const asked = askedSearch(parameters);
    const [results, drawings, { list, prices }, depositMode, locale, language] =
        await Promise.all([
            asked.word === '' ? null : readAnswer(asked),
            readDishDrawings(),
            readSearchData(),
            readDepositMode(),
            getLocale(),
            readInLanguage(),
        ]);
    const screen = (
        <PartMessages parts={['articles', 'search']}>
            <SearchHere
                depositMode={depositMode}
                drawings={drawings}
                list={list}
                prices={prices}
                search={searchOf(parameters)}
                titleWords={searchPageTitle(PAGE_IN_WORDS, language)}
            >
                {results !== null && countOf(results) > 0 ? null : (
                    <Start depositMode={depositMode} />
                )}
            </SearchHere>
        </PartMessages>
    );

    return results === null ? (
        screen
    ) : (
        <HandOver
            answers={[
                {
                    answer: results,
                    queryKey: queryKeys.searchResults(asked.word, locale),
                },
            ]}
        >
            {screen}
        </HandOver>
    );
}
