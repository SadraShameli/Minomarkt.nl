import type { Metadata } from 'next';

import {
    describePlace,
    PlacePage,
} from '~/blocks/product-overview/place-page';
import { PlaceKind } from '~/features/menu/catalogue/selection';
import type { SearchParams } from '~/views/types';

interface TagPageProps {
    readonly params: Promise<{ readonly tag: string }>;
    readonly searchParams: SearchParams;
}

export async function generateMetadata({
    params,
    searchParams,
}: TagPageProps): Promise<Metadata> {
    return describePlace({
        address: decodeURIComponent((await params).tag),
        kind: PlaceKind.Tag,
        searchParams,
    });
}

export default async function TagPage({
    params,
    searchParams,
}: TagPageProps) {
    return (
        <PlacePage
            address={decodeURIComponent((await params).tag)}
            kind={PlaceKind.Tag}
            searchParams={searchParams}
        />
    );
}
