import { addMinutes } from '@minomarkt/shared/dates';
import { RefundState } from '@minomarkt/shared/values/order';

import type { RefundRow } from './order-money.ts';

const MOLLIE_WAITS_MINUTES = 60;

export function refundChangedAt(refund: RefundRow): Date {
    const moments = {
        [RefundState.Requested]: null,
        [RefundState.Waiting]: refund.tried_at,
        [RefundState.AtMollie]: refund.accepted_at,
        [RefundState.Done]: refund.done_at,
        [RefundState.Failed]: refund.failed_at,
    } as const satisfies Readonly<Record<RefundState, Date | null>>;
    return moments[refund.state] ?? refund.requested_at;
}

export function refundTriedAgainAt(refund: RefundRow): Date | null {
    return refund.state === RefundState.Waiting
        ? addMinutes(refundChangedAt(refund), MOLLIE_WAITS_MINUTES)
        : null;
}
