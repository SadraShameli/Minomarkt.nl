import { useTranslations } from 'next-intl';
import * as z from 'zod';

import { PartMessages } from '~/components/part-messages';
import { CheckoutPartsProvider } from '~/features/checkout/checkout-parts';
import { CheckoutScreen } from '~/features/checkout/checkout-screen';
import { Words } from '~/views/parts/block-values';
import type { BlockProps } from '~/views/types';

const Values = z.object({ text: Words, title: Words });

export function Checkout({ block }: BlockProps) {
    const t = useTranslations('checkout');
    const { text, title } = Values.parse(block);

    return <CheckoutScreen introduction={text} title={title || t('title')} />;
}

export function CheckoutOnOtherPage(props: BlockProps) {
    return (
        <PartMessages parts={['cart', 'checkout', 'order']}>
            <CheckoutPartsProvider>
                <Checkout {...props} />
            </CheckoutPartsProvider>
        </PartMessages>
    );
}
