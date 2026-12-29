import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { BUILD_ONLY } from '~/lib/build-only';
import { pathOf } from '~/lib/paths';
import { askedQuestion } from '~/server/asked-question';

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY], question: BUILD_ONLY }];
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/~list/[question]/~place/[...path]'>): Promise<Metadata> {
    return describePlace({
        path: pathOf((await params).path),
        searchParams: askedQuestion(params),
    });
}

export default async function AskedPlacePage({
    params,
}: PageProps<'/[locale]/~list/[question]/~place/[...path]'>) {
    return (
        <PlacePage
            path={pathOf((await params).path)}
            searchParams={askedQuestion(params)}
        />
    );
}
