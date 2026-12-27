import type { Metadata } from 'next';

import { readAskedOrder } from '~/features/order/order-address';
import { OrderPage } from '~/features/order/order-page';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Je bestelling',
};

export default async function OrderReceivedPage(
    props: PageProps<'/[locale]/afrekenen/order-received/[number]'>,
) {
    return <OrderPage order={await readAskedOrder(props)} />;
}
