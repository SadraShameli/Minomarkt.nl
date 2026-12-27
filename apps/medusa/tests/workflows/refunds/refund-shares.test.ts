import {
    inventLine,
    inventRefund,
} from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { AmountPart, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    refundedColumns,
    withoutOpenRefunds,
} from '~/workflows/refunds/refund-shares';

const SHARE = {
    lineId: inventLine().line_item_id,
    part: AmountPart.Goods,
    vatRate: 900,
    pieces: 0,
    grossCents: 500,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 500,
    baseCents: 459,
    vatCents: 41,
    coupons: [],
};

describe('what a customer reads of a refund', () => {
    const accepted = inventRefund({
        lines: [SHARE],
        state: RefundState.AtMollie,
    });

    it.each([RefundState.Requested, RefundState.Waiting])(
        'leaves out a second one that is %s',
        (state) => {
            const refunds = [
                accepted,
                inventRefund({ id: 'refrec_two', lines: [SHARE], state }),
            ];
            const line = inventLine();
            const saved = { ...line, ...refundedColumns(line, refunds) };
            expect(saved.refunded_net_cents).toBe(1000);
            expect(withoutOpenRefunds([saved], refunds)).toEqual([
                { ...line, ...refundedColumns(line, [accepted]) },
            ]);
        },
    );

    it('keeps what is saved when no refund is open', () => {
        const line = inventLine({
            refunded_net_cents: 234,
            refunded_vat_cents: 19,
        });
        expect(withoutOpenRefunds([line], [accepted])).toEqual([line]);
    });
});
