import type { Metadata } from 'next';

import { ContentPage, describeContentPage } from '~/views/content-page';
import type { SearchParams } from '~/views/types';

type Path = Promise<{ readonly path: readonly string[] }>;

interface PathPageProps {
    readonly params: Path;
    readonly searchParams: SearchParams;
}

async function addressFrom(params: Path): Promise<string> {
    return `/${(await params).path.join('/')}/`;
}

export async function generateMetadata({
    params,
    searchParams,
}: PathPageProps): Promise<Metadata> {
    return describeContentPage(await addressFrom(params), searchParams);
}

export default async function PageOfPayload({
    params,
    searchParams,
}: PathPageProps) {
    return (
        <ContentPage
            address={await addressFrom(params)}
            searchParams={searchParams}
        />
    );
}
