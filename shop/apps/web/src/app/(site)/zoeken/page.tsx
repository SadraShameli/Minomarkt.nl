import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { searchMetadata } from '~/features/findability';
import {
    type AskedParameters,
    askedSearch,
    searchAddress,
    SearchParameter,
} from '~/features/search/page/search-address';
import { SearchScreen } from '~/features/search/page/search-screen';

interface SearchPageProps {
    readonly searchParams: Promise<AskedParameters>;
}

export async function generateMetadata({
    searchParams,
}: SearchPageProps): Promise<Metadata> {
    return searchMetadata(askedSearch(await searchParams).word);
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
    const asked = await searchParams;
    if (asked[SearchParameter.Word] === undefined) {
        redirect(searchAddress({ word: '' }));
    }
    return (
        <main>
            <SearchScreen asked={askedSearch(asked)} />
        </main>
    );
}
