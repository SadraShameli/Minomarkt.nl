import type { InferTypeOf } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    CORRECT_STEPS,
    ORDER_STEPS,
} from '@minomarkt/shared/values/order-steps';

import type { OrderRecord } from './models/order-record.ts';
import type { OrderStateChange } from './models/order-state-change.ts';
import type { OrdersService, StateColumns } from './service.ts';

export type OrderRow = InferTypeOf<typeof OrderRecord>;
export type StateChangeRow = InferTypeOf<typeof OrderStateChange>;

export const StepKind = {
    Forward: 'forward',
    Correction: 'correction',
} as const;

export type StepKind = (typeof StepKind)[keyof typeof StepKind];

export const StateReason = {
    Undone: 'undone',
} as const;

export type StateReason = (typeof StateReason)[keyof typeof StateReason];

export type StepRefusal =
    | typeof ProblemCode.AlreadyDone
    | typeof ProblemCode.ChangedMeanwhile
    | typeof ProblemCode.NotPossibleNow;

interface AskedStep {
    readonly from: OrderState | null;
    readonly to: OrderState;
    readonly kind: StepKind;
    readonly seenState: OrderState | null;
}

const FIRST_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.Received,
];

const FINAL_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.PickedUp,
    OrderState.NotPickedUp,
    OrderState.Cancelled,
]);

function possibleSteps(
    from: OrderState | null,
    kind: StepKind,
): readonly OrderState[] {
    if (from === null) {
        return FIRST_STATES;
    }
    return kind === StepKind.Correction
        ? CORRECT_STEPS[from]
        : ORDER_STEPS[from];
}

export function judgeStep({
    from,
    to,
    kind,
    seenState,
}: AskedStep): StepRefusal | null {
    const isCancelled =
        to === OrderState.CancelRequested && from === OrderState.Cancelled;
    if (from === to || isCancelled) {
        return ProblemCode.AlreadyDone;
    }
    if (!possibleSteps(from, kind).includes(to)) {
        return ProblemCode.NotPossibleNow;
    }
    return seenState !== null && seenState !== from
        ? ProblemCode.ChangedMeanwhile
        : null;
}

export function columnsAfterStep(
    record: OrderRow,
    to: OrderState,
    at: Date,
    holdUntil: Date | null,
): StateColumns {
    return {
        id: record.id,
        state: to,
        hold_until: to === OrderState.WaitingForPayment ? holdUntil : null,
        received_at:
            to === OrderState.Received
                ? (record.received_at ?? at)
                : record.received_at,
        picked_up_at: to === OrderState.PickedUp ? at : null,
        ended_at: FINAL_STATES.has(to) ? at : null,
    };
}

export async function readRecord(
    orders: OrdersService,
    orderId: string,
): Promise<OrderRow> {
    const [record] = await orders.listOrderRecords(
        { order_id: orderId },
        { take: 1 },
    );
    if (!record) {
        throw new Error(`Order ${orderId} has no record.`);
    }
    return record;
}

export async function readLastChange(
    orders: OrdersService,
    orderId: string,
): Promise<StateChangeRow | null> {
    const [change] = await orders.listOrderStateChanges(
        { order_id: orderId },
        { order: { changed_at: 'DESC', id: 'DESC' }, take: 1 },
    );
    return change ?? null;
}

export async function readCancelRequest(
    orders: OrdersService,
    orderId: string,
): Promise<StateChangeRow | null> {
    const [request] = await orders.listOrderStateChanges(
        { order_id: orderId, to_state: OrderState.CancelRequested },
        { order: { changed_at: 'DESC' }, take: 1 },
    );
    return request ?? null;
}
