import type { ArticleView as Article } from '~/server/content';

import { PlainView } from '../plain/plain-view';
import type { SearchParams } from '../types';

export function ArticleView({
    article,
    searchParams,
}: {
    readonly article: Article;
    readonly searchParams: SearchParams;
}) {
    return (
        <PlainView
            page={{ ...article, blocks: [], needsPassword: false }}
            searchParams={searchParams}
        />
    );
}
