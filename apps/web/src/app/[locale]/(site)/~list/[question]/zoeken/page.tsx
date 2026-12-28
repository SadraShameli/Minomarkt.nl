import type { Metadata } from 'next';

import { describeSearch } from '~/features/search/page/describe-search';
import { SearchScreen } from '~/features/search/page/search-screen';
import { BUILD_ONLY } from '~/lib/build-only';
import { askedQuestion } from '~/server/asked-question';

type AskedSearch = PageProps<'/[locale]/~list/[question]/zoeken'>;

export function generateStaticParams() {
    return [{ question: BUILD_ONLY }];
}

export function generateMetadata({ params }: AskedSearch): Promise<Metadata> {
    return describeSearch(askedQuestion(params));
}

export default function AskedSearchPage({ params }: AskedSearch) {
    return (
        <main>
            <SearchScreen searchParams={askedQuestion(params)} />
        </main>
    );
}
