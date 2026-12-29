import type { Metadata } from 'next';

import { describeSearch } from '~/features/search/page/describe-search';
import { SearchScreen } from '~/features/search/page/search-screen';
import { NOTHING_ASKED } from '~/lib/list-question';

export const prefetch = 'partial';

export function generateMetadata(): Promise<Metadata> {
    return describeSearch(NOTHING_ASKED);
}

export default function SearchPage() {
    return (
        <main>
            <SearchScreen searchParams={NOTHING_ASKED} />
        </main>
    );
}
