import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';

import type { RefundRow } from '../refunds/refund-shares.ts';

const OPEN_STATES: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

export type SavedRefund = Pick<
    RefundRow,
    | 'amount_cents'
    | 'id'
    | 'purpose'
    | 'requested_at'
    | 'state'
>;

export type RefundKind =
    | typeof MessageKind.OrderPartRefunded
    | typeof MessageKind.OrderRefunded;

export interface RefundMessage {
    readonly actionId: string;
    readonly amountCents: number;
    readonly changed: boolean;
    readonly kind: RefundKind;
    readonly refundIds: readonly string[];
}

function momentOf({ requested_at: requestedAt }: SavedRefund): number {
    return new Date(requestedAt).getTime();
}

function sumOf(refunds: readonly SavedRefund[]): number {
    return refunds.reduce((sum, refund) => sum + refund.amount_cents, 0);
}

export function refundMessage(
    refunds: readonly SavedRefund[],
    refundId: string,
    money: { chargedBackCents: number; paidCents: number },
): RefundMessage | null {
    const refund = refunds.find(({ id }) => id === refundId);
    if (!refund) {
        return null;
    }
    const moment = momentOf(refund);
    const action = refunds
        .filter((other) => momentOf(other) === moment)
        .toSorted((one, other) => one.id.localeCompare(other.id));
    const accepted = action.filter(
        ({ state }) => state !== RefundState.Failed,
    );
    const [first] = action;
    if (
        !first ||
        accepted.length === 0 ||
        action.some(({ state }) => OPEN_STATES.includes(state))
    ) {
        return null;
    }
    const refundedCents = sumOf(
        refunds.filter(
            (other) =>
                other.state !== RefundState.Failed &&
                !OPEN_STATES.includes(other.state) &&
                momentOf(other) <= moment,
        ),
    );
    const { chargedBackCents, paidCents } = money;
    const changed = accepted.every(
        ({ purpose }) => purpose === RefundPurpose.Difference,
    );
    return {
        actionId: first.id,
        amountCents: sumOf(accepted),
        changed,
        kind:
            !changed && refundedCents + chargedBackCents >= paidCents
                ? MessageKind.OrderRefunded
                : MessageKind.OrderPartRefunded,
        refundIds: accepted.map(({ id }) => id),
    };
}

export function refundMessageKey(
    orderId: string,
    kind: RefundKind,
    actionId: string,
): string {
    return `order:${orderId}:${kind}:${actionId}`;
}

export function receiptAddress(
    orderAddress: string,
    documentId: string,
): string {
    const [path = '', query = ''] = orderAddress.split('?');
    const parts = new URLSearchParams(query);
    parts.set('document', documentId);
    return `${path}bon/?${parts}`;
}
