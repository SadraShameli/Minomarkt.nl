import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ORDER_EXAMPLES } from '~/features/order/order-examples';
import { showOrder } from '~/features/order/order-shown';
import { readShopPages } from '~/features/order/shop-pages';
import { readSettings } from '~/server/shop';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Voorbeeld van een bestelling',
};

export default async function OrderExamplePage({
    params,
}: {
    readonly params: Promise<{ readonly place: string }>;
}) {
    const [{ place }, settings, pages] = await Promise.all([
        params,
        readSettings(),
        readShopPages(),
    ]);
    const example = ORDER_EXAMPLES[Number(place)];
    if (
        readMode() === ShopMode.Live ||
        example === undefined ||
        isProblem(settings)
    ) {
        notFound();
    }
    const { content } = showOrder({
        isSignedIn: example.view.account,
        order: { key: null, number: example.view.number },
        pages,
        settings,
        view: example.view,
    });
    return <main>{content}</main>;
}
