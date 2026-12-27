import type { Metadata } from 'next';

import { searchMetadata } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { askedSearch } from '~/features/search/page/search-address';
import { SearchScreen } from '~/features/search/page/search-screen';

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/zoeken'>): Promise<Metadata> {
    return searchMetadata(
        askedSearch(await searchParams).word,
        await readInLanguage(),
    );
}

export default async function SearchPage({
    searchParams,
}: PageProps<'/[locale]/zoeken'>) {
    return (
        <main>
            <SearchScreen asked={askedSearch(await searchParams)} />
        </main>
    );
}
