import type { Moment } from '@minomarkt/shared/shapes/basics';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import type { PresentState } from '../define.ts';

type StillUseful = (values: unknown, present: PresentState) => boolean;

export function always(): boolean {
    return true;
}

export function whileOrderIs(...states: readonly OrderState[]): StillUseful {
    return (_, { order }) => order !== null && states.includes(order.state);
}

export function beforePickup(values: unknown, present: PresentState): boolean {
    const startsAt = present.order?.pickupStartsAt ?? null;
    return (
        whileOrderIs(...TO_BE_PICKED_UP)(values, present) &&
        startsAt !== null &&
        present.now < startsAt
    );
}

export function untilExpired(
    { expiresAt }: { expiresAt: Moment },
    { now }: PresentState,
): boolean {
    return now < new Date(expiresAt);
}
