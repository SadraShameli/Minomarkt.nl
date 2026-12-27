import { type LedgerRow, oppositeRows } from '@minomarkt/money';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import { AmountRowKind } from '@minomarkt/shared/values/order';

export function rowsToSellAgain(
    ledgerOldestFirst: readonly LedgerRow[],
): RateAmounts[] {
    let reversed: LedgerRow[] = [];
    for (const row of ledgerOldestFirst) {
        if (row.kind === AmountRowKind.Reversed) {
            reversed.push(row);
        }
        if (row.kind === AmountRowKind.Sale) {
            reversed = [];
        }
    }
    return oppositeRows(reversed);
}
