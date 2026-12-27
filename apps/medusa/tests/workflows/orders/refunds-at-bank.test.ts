import {
    at,
    inventRefund,
} from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import {
    AmountPart,
    AmountRowKind,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { refundsSinceBank } from '~/workflows/orders/refunds-at-bank';

const SHARE = {
    lineId: 'line_soup',
    part: AmountPart.Goods,
    vatRate: 900,
    pieces: 1,
    grossCents: 550,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 550,
    baseCents: 505,
    vatCents: 45,
    coupons: [],
};

const ROWS = [
    {
        created_at: at('12:00'),
        kind: AmountRowKind.Chargeback,
        source_id: 'chargeb_one',
    },
    {
        created_at: at('14:00'),
        kind: AmountRowKind.ChargebackReversed,
        source_id: 'chargeb_one',
    },
];

function refundAt(time: string, changes: object = {}) {
    return inventRefund({
        created_at: at(time),
        id: `refrec_${time}`,
        lines: [SHARE],
        requested_at: at(time),
        ...changes,
    });
}

describe('the refunds that a change must look at', () => {
    it('are the first one while the bank had the money, and all later', () => {
        const refunds = ['15:00', '11:00', '13:00'].map((time) =>
            refundAt(time),
        );
        expect(refundsSinceBank(refunds, ROWS)).toEqual({
            at: at('13:00'),
            refunds: [[SHARE], [SHARE]],
        });
    });

    it('are none before a chargeback or after it was reversed', () => {
        expect(
            refundsSinceBank([refundAt('11:00'), refundAt('15:00')], ROWS),
        ).toBeNull();
    });

    it.each([
        ['failed', { state: RefundState.Failed }],
        ['of a difference', { purpose: RefundPurpose.Difference }],
        ['without dishes', { lines: null }],
    ])('leave out one that is %s', (_name, changes) => {
        expect(refundsSinceBank([refundAt('13:00', changes)], ROWS)).toBeNull();
    });

    it('take the parts of one refund over two payments together', () => {
        const parts = [
            refundAt('13:00'),
            refundAt('13:00', { id: 'refrec_other' }),
        ];
        expect(refundsSinceBank(parts, ROWS)?.refunds).toEqual([
            [SHARE, SHARE],
        ]);
    });
});
