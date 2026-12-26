'use client';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import {
    OpeningStatus,
    OpeningText,
} from '~/components/page/opening-status';

import { openingWithHint } from './order-hint';

export function PickupStatus({
    className,
    status,
}: {
    readonly className?: string;
    readonly status: ShopStatus;
}) {
    return (
        <OpeningStatus
            className={className}
            days={status.pickupHours}
            describe={(now) => openingWithHint(now, status)}
            now={status.now}
            otherDays={status.otherDays}
        />
    );
}

export function PickupText({ status }: { readonly status: ShopStatus }) {
    return (
        <OpeningText
            days={status.pickupHours}
            describe={(now) => openingWithHint(now, status)}
            now={status.now}
            otherDays={status.otherDays}
        />
    );
}
