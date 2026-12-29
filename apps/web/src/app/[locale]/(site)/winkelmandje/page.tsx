import type { Metadata } from 'next';

import { routes } from '~/lib/routes';
import { CartView } from '~/views/cart/cart-view';
import { describeContentPage } from '~/views/describe-content-page';
import { PageFrame } from '~/views/page-frame';

export function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/winkelmandje'>): Promise<Metadata> {
    return describeContentPage(routes.cart, searchParams);
}

export default function CartPage({
    searchParams,
}: PageProps<'/[locale]/winkelmandje'>) {
    return (
        <PageFrame address={routes.cart}>
            {(page) => <CartView page={page} searchParams={searchParams} />}
        </PageFrame>
    );
}
