import type { Metadata } from 'next';

import { ContentPage, describeContentPage } from '~/views/content-page';

type Path = Promise<{ readonly path: readonly string[] }>;

async function addressFrom(params: Path): Promise<string> {
    return `/${(await params).path.join('/')}/`;
}

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/[locale]/[...path]'>): Promise<Metadata> {
    return describeContentPage(await addressFrom(params), searchParams);
}

export default async function PageOfPayload({
    params,
    searchParams,
}: PageProps<'/[locale]/[...path]'>) {
    return (
        <ContentPage
            address={await addressFrom(params)}
            searchParams={searchParams}
        />
    );
}
