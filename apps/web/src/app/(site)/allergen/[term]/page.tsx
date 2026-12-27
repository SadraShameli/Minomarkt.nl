import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/allergen/[term]'>): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).term),
        kind: PlaceKind.Allergen,
        searchParams,
    });
}

export default async function AllergenPage({
    params,
    searchParams,
}: PageProps<'/allergen/[term]'>) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).term)}
            kind={PlaceKind.Allergen}
            searchParams={searchParams}
        />
    );
}
