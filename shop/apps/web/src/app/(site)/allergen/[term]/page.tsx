import type { Metadata } from 'next';

import {
    describePlace,
    PlacePage,
} from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import type { SearchParams } from '~/views/types';

interface AllergenPageProps {
    readonly params: Promise<{ readonly term: string }>;
    readonly searchParams: SearchParams;
}

export async function generateMetadata({
    params,
    searchParams,
}: AllergenPageProps): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).term),
        kind: PlaceKind.Allergen,
        searchParams,
    });
}

export default async function AllergenPage({
    params,
    searchParams,
}: AllergenPageProps) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).term)}
            kind={PlaceKind.Allergen}
            searchParams={searchParams}
        />
    );
}
