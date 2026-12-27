import {
    AmountRowKind,
    RefundPurpose,
    RefundSource,
    RefundState,
} from '@minomarkt/shared/values/order';

import {
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';

import type { ChargebackRow, RefundRow } from './refund-shares';

interface ReturnedFacts {
    readonly chargebacks: readonly Pick<ChargebackRow, 'id'>[];
    readonly ledger: readonly Pick<
        StoredRow,
        'kind' | 'net_cents' | 'source_id'
    >[];
    readonly refunds: readonly Pick<
        RefundRow,
        'amount_cents' | 'change_id' | 'purpose' | 'source' | 'state'
    >[];
}

export function returnedCentsOwed({
    chargebacks,
    ledger,
    refunds,
}: ReturnedFacts): number {
    const ids = new Set(chargebacks.map(({ id }) => id));
    const takenOff = standingRows(ledger)
        .filter(
            ({ kind, source_id: source }) =>
                kind === AmountRowKind.Change &&
                ids.has(source.split(':', 1)[0] ?? source),
        )
        .reduce((sum, { net_cents: cents }) => sum - cents, 0);
    const paidByStaff = refunds
        .filter(
            ({ change_id: changeId, purpose, source, state }) =>
                changeId === null &&
                purpose === RefundPurpose.Difference &&
                source !== RefundSource.System &&
                state !== RefundState.Failed,
        )
        .reduce((sum, { amount_cents: cents }) => sum + cents, 0);
    return Math.max(0, takenOff - paidByStaff);
}
