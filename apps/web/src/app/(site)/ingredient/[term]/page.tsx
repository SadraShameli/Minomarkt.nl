import type { Metadata } from 'next';

import { describePlace, PlacePage } from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/ingredient/[term]'>): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).term),
        kind: PlaceKind.Ingredient,
        searchParams,
    });
}

export default async function IngredientPage({
    params,
    searchParams,
}: PageProps<'/ingredient/[term]'>) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).term)}
            kind={PlaceKind.Ingredient}
            searchParams={searchParams}
        />
    );
}
