import type { Metadata } from 'next';

import {
    describePlace,
    PlacePage,
} from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import type { SearchParams } from '~/views/types';

interface IngredientPageProps {
    readonly params: Promise<{ readonly term: string }>;
    readonly searchParams: SearchParams;
}

export async function generateMetadata({
    params,
    searchParams,
}: IngredientPageProps): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).term),
        kind: PlaceKind.Ingredient,
        searchParams,
    });
}

export default async function IngredientPage({
    params,
    searchParams,
}: IngredientPageProps) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).term)}
            kind={PlaceKind.Ingredient}
            searchParams={searchParams}
        />
    );
}
