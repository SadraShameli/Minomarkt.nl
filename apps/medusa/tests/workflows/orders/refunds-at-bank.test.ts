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

import { wasRefundedAtBank } from '~/workflows/orders/refunds-at-bank';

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

describe('a refund while the bank had the money', () => {
    it.each([
        ['11:00', false],
        ['13:00', true],
        ['15:00', false],
    ])('at %s is one: %s', (time, isAtBank) => {
        expect(wasRefundedAtBank([refundAt(time)], ROWS)).toBe(isAtBank);
    });

    it.each([
        ['failed', { state: RefundState.Failed }],
        ['of a difference', { purpose: RefundPurpose.Difference }],
        ['without dishes', { lines: null }],
    ])('is not one that is %s', (_name, changes) => {
        expect(wasRefundedAtBank([refundAt('13:00', changes)], ROWS)).toBe(
            false,
        );
    });
});
