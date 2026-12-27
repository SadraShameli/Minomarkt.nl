import type { Metadata } from 'next';

import { readAskedOrder } from '~/features/order/order-address';
import { PayPage } from '~/features/order/pay-page';

export const metadata: Metadata = {
    title: 'Betaling afronden',
};

export default async function OrderPayPage(
    props: PageProps<'/[locale]/afrekenen/order-pay/[number]'>,
) {
    return <PayPage order={await readAskedOrder(props)} />;
}
