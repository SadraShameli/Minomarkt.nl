import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/product-tag/[tag]'>): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).tag),
        kind: PlaceKind.Tag,
        searchParams,
    });
}

export default async function TagPage({
    params,
    searchParams,
}: PageProps<'/product-tag/[tag]'>) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).tag)}
            kind={PlaceKind.Tag}
            searchParams={searchParams}
        />
    );
}
