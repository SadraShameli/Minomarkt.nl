'use client';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { useTranslations } from 'next-intl';

import { OpeningStatus } from '~/components/page/opening-status';
import { useShopWords } from '~/components/problem-text/shop-words';

import { openingWithHint } from './order-hint';

export function PickupStatus({
    className,
    status,
}: {
    readonly className?: string;
    readonly status: ShopStatus;
}) {
    const t = useTranslations('opening');
    const words = useShopWords();

    return (
        <OpeningStatus
            className={className}
            days={status.pickupHours}
            describe={(now, moment) =>
                openingWithHint(now, status, moment, t, words)
            }
            hasClock
            now={status.now}
            otherDays={status.otherDays}
        />
    );
}
