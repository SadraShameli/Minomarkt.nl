import type { Metadata } from 'next';

import { ContentPage, describeContentPage } from '~/views/content-page';
import type { SearchParams } from '~/views/types';

type Path = Promise<{ readonly path: readonly string[] }>;

async function addressFrom(params: Path): Promise<string> {
    return `/${(await params).path.join('/')}/`;
}

export async function generateMetadata({
    params,
}: {
    readonly params: Path;
}): Promise<Metadata> {
    return describeContentPage(await addressFrom(params));
}

export default async function PageOfPayload({
    params,
    searchParams,
}: {
    readonly params: Path;
    readonly searchParams: SearchParams;
}) {
    return (
        <ContentPage
            address={await addressFrom(params)}
            searchParams={searchParams}
        />
    );
}
