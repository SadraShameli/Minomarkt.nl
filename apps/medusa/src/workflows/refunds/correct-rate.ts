import type { moveAmounts } from '@minomarkt/money';
import { AmountRowKind } from '@minomarkt/shared/values/order';

import {
    type NewAmountRows,
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';

import type { CorrectedVat } from './refund-shares';

export interface RateCorrection {
    readonly correctedVat: readonly CorrectedVat[];
    readonly rows: readonly NewAmountRows[];
}

export const NO_CORRECTION: RateCorrection = { correctedVat: [], rows: [] };

export function correctionOf(
    after: ReturnType<typeof moveAmounts>,
    booking: Pick<NewAmountRows, 'bookedOn' | 'orderId' | 'sourceId'>,
    stored: readonly StoredRow[],
): RateCorrection {
    const isInLedger = standingRows(stored).length > 0;
    const shared = { ...booking, paidAfterHold: false };
    return {
        correctedVat: after.lines.map(({ lineId, part, vatCents }) => ({
            lineId,
            part,
            vatCents,
        })),
        rows: isInLedger
            ? [
                  {
                      ...shared,
                      kind: AmountRowKind.Reversed,
                      rows: after.reversedRows,
                  },
                  {
                      ...shared,
                      kind: AmountRowKind.Sale,
                      rows: after.saleRows,
                  },
              ]
            : [],
    };
}
