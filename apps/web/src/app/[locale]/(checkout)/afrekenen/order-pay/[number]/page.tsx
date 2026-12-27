import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { readAskedOrder } from '~/features/order/order-address';
import { PayPage } from '~/features/order/pay-page';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('pages');
    return {
        title: t('titles.payment'),
    };
}

export default async function OrderPayPage(
    props: PageProps<'/[locale]/afrekenen/order-pay/[number]'>,
) {
    return <PayPage order={await readAskedOrder(props)} />;
}
