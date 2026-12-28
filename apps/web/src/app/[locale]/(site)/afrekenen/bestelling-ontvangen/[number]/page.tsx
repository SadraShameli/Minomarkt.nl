import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { readAskedOrder } from '~/features/order/order-address';
import { OrderPage } from '~/features/order/order-page';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('pages');
    return {
        robots: { follow: false, index: false },
        title: t('titles.order'),
    };
}

export default async function OrderReceivedPage(
    props: PageProps<'/[locale]/afrekenen/bestelling-ontvangen/[number]'>,
) {
    return <OrderPage order={await readAskedOrder(props)} />;
}
