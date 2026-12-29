import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { NOTHING_ASKED } from '~/lib/list-question';
import { pathOf } from '~/lib/paths';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';
import { ORDER_VIEWS } from '~/views/order-views';

type Kept = PageProps<'/[locale]/~order/[...path]'>;

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY] }];
}

export async function generateMetadata({ params }: Kept): Promise<Metadata> {
    return describeContentPage(pathOf((await params).path), NOTHING_ASKED);
}

export default async function KeptOrderPage({ params }: Kept) {
    return (
        <ContentPage
            address={pathOf((await params).path)}
            searchParams={NOTHING_ASKED}
            views={ORDER_VIEWS}
        />
    );
}
