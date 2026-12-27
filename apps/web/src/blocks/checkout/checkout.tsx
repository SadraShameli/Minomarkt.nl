import { useTranslations } from 'next-intl';
import * as z from 'zod';

import { PartMessages } from '~/components/part-messages';
import { CheckoutScreen } from '~/features/checkout/checkout-screen';
import { Words } from '~/views/parts/block-values';
import type { BlockProps } from '~/views/types';

const Values = z.object({ text: Words, title: Words });

export function Checkout({ block }: BlockProps) {
    const t = useTranslations('checkout');
    const { text, title } = Values.parse(block);

    return (
        <PartMessages parts={['checkout', 'order']}>
            <CheckoutScreen introduction={text} title={title || t('title')} />
        </PartMessages>
    );
}
