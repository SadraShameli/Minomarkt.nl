import type { Metadata } from 'next';

import {
    describePlace,
    PlacePage,
} from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import type { SearchParams } from '~/views/types';

interface CategoryPageProps {
    readonly params: Promise<{ readonly category: readonly string[] }>;
    readonly searchParams: SearchParams;
}

async function readAddresses(
    params: CategoryPageProps['params'],
): Promise<{ readonly address: string; readonly path: string }> {
    const segments = (await params).category.map(decodeURIComponent);
    return {
        address: segments.at(-1) ?? '',
        path: `/product-category/${segments.join('/')}/`,
    };
}

export async function generateMetadata({
    params,
    searchParams,
}: CategoryPageProps): Promise<Metadata> {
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
}: CategoryPageProps) {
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
