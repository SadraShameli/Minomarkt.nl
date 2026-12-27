import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';

import type { RefundRow } from '~/workflows/refunds/refund-shares';

export type SavedRefund = Pick<
    RefundRow,
    'amount_cents' | 'id' | 'purpose' | 'requested_at' | 'state'
>;

export type RefundKind =
    typeof MessageKind.OrderPartRefunded | typeof MessageKind.OrderRefunded;

export interface RefundMessage {
    readonly actionId: string;
    readonly amountCents: number;
    readonly changed: boolean;
    readonly kind: RefundKind;
    readonly refundedEarlierCents: number;
}

function momentOf({ requested_at: requestedAt }: SavedRefund): number {
    return new Date(requestedAt).getTime();
}

function sumOf(refunds: readonly SavedRefund[]): number {
    return refunds.reduce((sum, refund) => sum + refund.amount_cents, 0);
}

function isAccepted({ state }: SavedRefund): boolean {
    return state !== RefundState.Failed && !OPEN_REFUNDS.includes(state);
}

function refundedBefore(
    refunds: readonly SavedRefund[],
    moment: number,
): number {
    return sumOf(
        refunds.filter(
            (refund) =>
                refund.purpose === RefundPurpose.Order &&
                isAccepted(refund) &&
                momentOf(refund) < moment,
        ),
    );
}

export interface RefundOfReceipt {
    readonly changed: boolean;
    readonly refundedEarlierCents: number;
}

export function refundOfReceipt(
    refunds: readonly SavedRefund[],
    refundId: string | null,
): RefundOfReceipt {
    const refund = refunds.find(({ id }) => id === refundId);
    return {
        changed: refund?.purpose === RefundPurpose.Difference,
        refundedEarlierCents: refund
            ? refundedBefore(refunds, momentOf(refund))
            : 0,
    };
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
    const accepted = action.filter(({ state }) => state !== RefundState.Failed);
    const [first] = action;
    if (
        !first ||
        accepted.length === 0 ||
        action.some(({ state }) => OPEN_REFUNDS.includes(state))
    ) {
        return null;
    }
    const refundedCents = sumOf(
        refunds.filter(
            (other) => isAccepted(other) && momentOf(other) <= moment,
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
        refundedEarlierCents: refundedBefore(refunds, moment),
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
    const [path = '', query = ''] = orderAddress.split('?', 2);
    const parts = new URLSearchParams(query);
    parts.set('document', documentId);
    return `${path}bon/?${parts}`;
}
