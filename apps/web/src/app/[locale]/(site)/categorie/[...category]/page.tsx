import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import { routes } from '~/lib/routes';

async function readAddresses(
    params: PageProps<'/[locale]/categorie/[...category]'>['params'],
): Promise<{ readonly address: string; readonly path: string }> {
    const segments = (await params).category.map(decodeURIComponent);
    return {
        address: segments.at(-1) ?? '',
        path: routes.category({ address: segments.join('/') }),
    };
}

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/[locale]/categorie/[...category]'>): Promise<Metadata> {
    const { address } = await readAddresses(params);
    return describePlace({
        address,
        kind: PlaceKind.Category,
        searchParams,
    });
}

export default async function CategoryPage({
    params,
    searchParams,
}: PageProps<'/[locale]/categorie/[...category]'>) {
    const { address, path } = await readAddresses(params);
    return (
        <PlacePage
            address={address}
            kind={PlaceKind.Category}
            path={path}
            searchParams={searchParams}
        />
    );
}
