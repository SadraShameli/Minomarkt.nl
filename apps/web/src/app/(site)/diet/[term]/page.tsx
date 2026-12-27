import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/diet/[term]'>): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).term),
        kind: PlaceKind.Diet,
        searchParams,
    });
}

export default async function DietPage({
    params,
    searchParams,
}: PageProps<'/diet/[term]'>) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).term)}
            kind={PlaceKind.Diet}
            searchParams={searchParams}
        />
    );
}
