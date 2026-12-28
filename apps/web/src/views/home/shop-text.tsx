'use client';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import { useClock } from '~/components/page/opening-status';
import { orderingOffText } from '~/components/problem-text/checkout';
import { useShopWords } from '~/components/problem-text/shop-words';
import { isOrderingOn } from '~/features/pickup-status/order-hint';

import { PanelText } from './panel-parts';

interface ShopTextProps {
    readonly className?: string;
    readonly status: null | Pick<ShopStatus, 'orderingOn' | 'reopensAt'>;
    readonly text: string;
}

export function ShopText({ className, status, text }: ShopTextProps) {
    const words = useShopWords();
    const moment = useClock();
    const sentences = [
        text,
        status === null || isOrderingOn(status, moment)
            ? ''
            : orderingOffText(status.reopensAt, words),
    ].filter(Boolean);

    return <PanelText className={className}>{sentences.join(' ')}</PanelText>;
}
