import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { searchMetadata } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import {
    askedSearch,
    searchAddress,
    SearchParameter,
} from '~/features/search/page/search-address';
import { SearchScreen } from '~/features/search/page/search-screen';
import { redirect } from '~/lib/i18n/navigation';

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
    const asked = await searchParams;
    if (asked[SearchParameter.Word] === undefined) {
        redirect({
            href: searchAddress({ word: '' }),
            locale: await getLocale(),
        });
    }
    return (
        <main>
            <SearchScreen asked={askedSearch(asked)} />
        </main>
    );
}
