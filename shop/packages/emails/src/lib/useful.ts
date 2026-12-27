import { timeOf } from '@minomarkt/shared/dates';
import type { ClockTime, Moment } from '@minomarkt/shared/shapes/basics';
import { OrderState } from '@minomarkt/shared/values/order';

import type { PresentState } from '../define.ts';

export const IN_THE_KITCHEN: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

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
        whileOrderIs(...IN_THE_KITCHEN)(values, present) &&
        startsAt !== null &&
        present.now < startsAt
    );
}

export function whilePickupStarts(
    { start }: { start: ClockTime },
    present: PresentState,
): boolean {
    const startsAt = present.order?.pickupStartsAt ?? null;
    return (
        whileOrderIs(...IN_THE_KITCHEN)(null, present) &&
        startsAt !== null &&
        timeOf(startsAt) === start
    );
}

export function untilExpired(
    { expiresAt }: { expiresAt: Moment },
    { now }: PresentState,
): boolean {
    return now < new Date(expiresAt);
}
