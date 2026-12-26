'use client';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import { OpeningStatus } from '~/components/page/opening-status';

import { openingWithHint } from './order-hint';

export function PickupStatus({
    className,
    hasClock,
    status,
}: {
    readonly className?: string;
    readonly hasClock?: boolean;
    readonly status: ShopStatus;
}) {
    return (
        <OpeningStatus
            className={className}
            days={status.pickupHours}
            describe={(now) => openingWithHint(now, status)}
            hasClock={hasClock}
            now={status.now}
            otherDays={status.otherDays}
        />
    );
}
