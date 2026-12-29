import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { BUILD_ONLY } from '~/lib/build-only';
import { NOTHING_ASKED } from '~/lib/list-question';
import { routes } from '~/lib/routes';

async function readPath(
    params: PageProps<'/[locale]/categorie/[...category]'>['params'],
): Promise<string> {
    const segments = (await params).category.map(decodeURIComponent);
    return routes.category({ address: segments.join('/') });
}

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ category: [BUILD_ONLY] }];
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/categorie/[...category]'>): Promise<Metadata> {
    return describePlace({
        path: await readPath(params),
        searchParams: NOTHING_ASKED,
    });
}

export default async function CategoryPage({
    params,
}: PageProps<'/[locale]/categorie/[...category]'>) {
    return (
        <PlacePage path={await readPath(params)} searchParams={NOTHING_ASKED} />
    );
}
