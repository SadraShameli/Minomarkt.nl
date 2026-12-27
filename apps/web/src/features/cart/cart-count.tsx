'use client';

import { useTranslations } from 'next-intl';

import { Waiting, WaitingPart, WaitingShape } from '~/components/page/waiting';
import { Badge } from '~/components/ui/badge';

import { useCart } from './cart-provider';

export function CartCount() {
    const t = useTranslations('frame');
    const { changesDishes, count } = useCart();

    if (count === 0) {
        return null;
    }

    return (
        <Badge className="absolute top-0.5 start-5.5 z-1 h-[max(var(--spacing-size-20-22),1.35em)] min-w-size-20-22 justify-center bg-primary-700 px-1.5 text-[14px] leading-none font-bold text-white tabular-nums desktop:start-7">
            <Waiting isWaiting={changesDishes} render={<span aria-hidden />}>
                <WaitingPart shape={WaitingShape.Dots}>{count}</WaitingPart>
            </Waiting>
            <span className="sr-only">{t('cartCount', { count })}</span>
        </Badge>
    );
}
