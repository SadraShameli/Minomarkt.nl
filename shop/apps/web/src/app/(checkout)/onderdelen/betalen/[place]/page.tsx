import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ORDER_EXAMPLES } from '~/features/order/order-examples';
import { payScreen } from '~/features/order/pay-screen';
import { readShopPages } from '~/features/order/shop-pages';
import { readSettings } from '~/server/shop';

export const metadata: Metadata = {
    title: 'Voorbeeld van de betaalpagina',
};

export default async function PayExamplePage({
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
    const { view } = example;
    return (
        payScreen({
            order: { key: null, number: view.number },
            pages,
            settings,
            view,
        }) ?? <p className="px-gutter py-panel">Hier is niets te betalen.</p>
    );
}
