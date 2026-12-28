import { inventRefund } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import {
    AmountRowKind,
    RefundPurpose,
    RefundSource,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { returnedCentsOwed } from '~/workflows/refunds/returned-money';

const chargebacks = [{ id: 'chargeb_one' }];

function change(sourceId: string, netCents: number) {
    return {
        kind: AmountRowKind.Change,
        net_cents: netCents,
        source_id: sourceId,
    };
}

const ledger = [change('chargeb_one', -550), change('ordch_one', -300)];

describe('money of a bank that staff still give back', () => {
    it('is not the difference of a change', () => {
        expect(returnedCentsOwed({ chargebacks, ledger, refunds: [] })).toBe(
            550,
        );
        expect(
            returnedCentsOwed({ chargebacks: [], ledger, refunds: [] }),
        ).toBe(0);
    });

    it('is nothing any more when the booking was undone', () => {
        const undone = [...ledger, change('chargeb_one:undone', 550)];
        expect(
            returnedCentsOwed({ chargebacks, ledger: undone, refunds: [] }),
        ).toBe(0);
    });

    it.each([
        ['paid back by staff', {}, 0],
        ['on its way', { state: RefundState.Requested }, 0],
        ['refused', { state: RefundState.Failed }, 550],
        ['of a change', { change_id: 'ordch_one' }, 550],
        ['sent by the shop itself', { source: RefundSource.System }, 550],
        ['of dishes', { purpose: RefundPurpose.Order }, 550],
    ])('counts a refund that is %s', (_name, changes, owed) => {
        const refund = inventRefund({
            amount_cents: 550,
            purpose: RefundPurpose.Difference,
            ...changes,
        });
        expect(
            returnedCentsOwed({ chargebacks, ledger, refunds: [refund] }),
        ).toBe(owed);
    });
});
