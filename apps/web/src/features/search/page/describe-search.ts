import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { searchMetadata } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';

import { askedSearch } from './search-address';

export async function describeSearch(
    searchParams: Promise<SearchParams>,
): Promise<Metadata> {
    const [asked, language] = await Promise.all([
        searchParams,
        readInLanguage(),
    ]);
    return searchMetadata(askedSearch(asked).word, language);
}
