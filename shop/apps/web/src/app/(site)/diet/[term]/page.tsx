import type { Metadata } from 'next';

import {
    describePlace,
    PlacePage,
} from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import type { SearchParams } from '~/views/types';

interface DietPageProps {
    readonly params: Promise<{ readonly term: string }>;
    readonly searchParams: SearchParams;
}

export async function generateMetadata({
    params,
    searchParams,
}: DietPageProps): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).term),
        kind: PlaceKind.Diet,
        searchParams,
    });
}

export default async function DietPage({
    params,
    searchParams,
}: DietPageProps) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).term)}
            kind={PlaceKind.Diet}
            searchParams={searchParams}
        />
    );
}
