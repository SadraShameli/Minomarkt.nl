import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';

type Path = Promise<{ readonly path: readonly string[] }>;

async function addressFrom(params: Path): Promise<string> {
    return `/${(await params).path.join('/')}/`;
}

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY] }];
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
