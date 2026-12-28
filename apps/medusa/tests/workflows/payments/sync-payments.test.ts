import { ordered, PATH_ORDER } from '@minomarkt/money/tests/orders';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    AmountRowKind,
    RefundPurpose,
    RefundSource,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { RefundStatus } from '~/modules/mollie/schemas';
import { splitOutsideRefund } from '~/workflows/payments/sync-outside';
import { startOfLists } from '~/workflows/payments/sync-payments';
import {
    endOfRefund,
    givenWithoutRows,
    isDueAgain,
    unfinishedFailures,
    untoldReturns,
    wasRefused,
} from '~/workflows/payments/sync-refunds';
import type { LineRow } from '~/workflows/place/save-line-amounts';
import type { StoredRow } from '~/workflows/place/write-amount-rows';
import {
    refundedColumns,
    type RefundRow,
} from '~/workflows/refunds/refund-shares';

vi.mock('~/modules/system/settings/read', () => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

const NOW = new Date('2027-01-09T12:00:00Z');
const LINES = ordered(PATH_ORDER);

function minutesAgo(minutes: number): Date {
    return new Date(NOW.getTime() - minutes * 60_000);
}

describe('isDueAgain', () => {
    it.each([
        [RefundState.Requested, 15, false],
        [RefundState.Requested, 16, true],
        [RefundState.Waiting, 59, false],
        [RefundState.Waiting, 60, true],
        [RefundState.AtMollie, 600, false],
        [RefundState.Failed, 600, false],
    ])('%s, tried %i minutes ago: %s', (state, minutes, due) => {
        const refund = {
            state,
            requested_at: minutesAgo(900),
            tried_at: minutesAgo(minutes),
        };
        expect(isDueAgain(refund, NOW)).toBe(due);
    });

    it('counts from the request when it was never tried', () => {
        const refund = {
            state: RefundState.Requested,
            requested_at: minutesAgo(16),
            tried_at: null,
        };
        expect(isDueAgain(refund, NOW)).toBe(true);
    });
});

describe('endOfRefund', () => {
    it.each([
        [RefundStatus.Queued, null],
        [RefundStatus.Pending, null],
        [RefundStatus.Processing, null],
        [RefundStatus.Refunded, RefundState.Done],
        [RefundStatus.Failed, RefundState.Failed],
        [RefundStatus.Canceled, RefundState.Failed],
    ])('reads %s as %s', (status, state) => {
        expect(endOfRefund(status)).toBe(state);
    });
});

describe('startOfLists', () => {
    it('goes back a day before the last complete turn', () => {
        expect(startOfLists(minutesAgo(5), NOW)).toEqual(
            minutesAgo(24 * 60 + 5),
        );
        expect(startOfLists(null, NOW)).toEqual(minutesAgo(180 * 24 * 60));
    });
});

describe('wasRefused', () => {
    const failed = {
        id: 'refrec_1',
        state: RefundState.Failed,
        failed_at: minutesAgo(10),
        retry_of: null,
    } as RefundRow;

    it('waits for the owner after a refusal during the cancel (32)', () => {
        expect(wasRefused([failed], minutesAgo(20))).toBe(true);
    });

    it('goes on after an older failure or a new try (23)', () => {
        expect(wasRefused([failed], minutesAgo(5))).toBe(false);
        const retry = {
            ...failed,
            id: 'refrec_2',
            state: RefundState.AtMollie,
            retry_of: 'refrec_1',
        };
        expect(wasRefused([failed, retry], minutesAgo(20))).toBe(false);
    });
});

describe('untoldReturns', () => {
    const returned = {
        accepted_at: minutesAgo(10),
        id: 'refrec_1',
        order_id: 'order_1',
        source: RefundSource.System,
        state: RefundState.AtMollie,
    } as RefundRow;
    const find = (changes: Partial<RefundRow> = {}, told: string[] = []) =>
        untoldReturns(
            [{ ...returned, ...changes }],
            new Set(told),
            minutesAgo(2),
        );

    it('finds a payment that went back without a word', () => {
        expect(find()).toHaveLength(1);
        expect(find({ state: RefundState.Done })).toHaveLength(1);
    });

    it('is silent once the alert stands in the dashboard', () => {
        const key = 'alert:payment_sent_back:order_1:refrec_1:dashboard';
        expect(find({}, [key])).toEqual([]);
    });

    it.each([
        ['is on its way', { state: RefundState.Requested }],
        ['failed', { state: RefundState.Failed }],
        ['went back just now', { accepted_at: minutesAgo(1) }],
        ['was made in Mollie itself', { source: RefundSource.MollieScreen }],
    ])('leaves a payment that %s', (_name, changes) => {
        expect(find(changes)).toEqual([]);
    });
});

describe('unfinishedFailures', () => {
    const failed = {
        failed_at: minutesAgo(10),
        id: 'refrec_1',
        lines: null,
        purpose: RefundPurpose.Order,
        state: RefundState.Failed,
    } as RefundRow;
    const row = (kind: AmountRowKind) =>
        ({ kind, source_id: 'refrec_1' }) as StoredRow;
    const share = {
        ...splitOutsideRefund(300, 0, LINES)[0]?.lines?.[0],
    } as LineAmounts;
    const withShare = {
        ...failed,
        lines: [share],
    };
    const line = (refunds: readonly RefundRow[]) => {
        const own = {
            id: 'ordline_1',
            line_item_id: share.lineId,
            part: share.part,
        };
        return { ...own, ...refundedColumns(own, refunds) } as LineRow;
    };
    const counted = { ...withShare, state: RefundState.Requested };

    it('finds a failure that stopped before its opposite rows (23)', () => {
        expect(
            unfinishedFailures([failed], [row(AmountRowKind.Refund)], []),
        ).toEqual([failed]);
    });

    it('finds a refusal whose shares still count as given back (22)', () => {
        expect(unfinishedFailures([withShare], [], [line([counted])])).toEqual([
            withShare,
        ]);
    });

    it('leaves a failure that is finished', () => {
        expect(unfinishedFailures([failed], [], [])).toEqual([]);
        expect(
            unfinishedFailures([withShare], [], [line([withShare])]),
        ).toEqual([]);
        expect(
            unfinishedFailures(
                [failed],
                [row(AmountRowKind.Refund), row(AmountRowKind.RefundFailed)],
                [],
            ),
        ).toEqual([]);
    });
});

describe('givenWithoutRows', () => {
    const given = { id: 'refrec_1', state: RefundState.Done } as RefundRow;

    it('finds a refund by hand that stopped before its rows (24)', () => {
        expect(givenWithoutRows([given], [])).toEqual([given]);
    });

    it('leaves a refund that has its rows', () => {
        const row = {
            kind: AmountRowKind.Refund,
            source_id: 'refrec_1',
        } as StoredRow;
        expect(givenWithoutRows([given], [row])).toEqual([]);
    });
});

describe('splitOutsideRefund', () => {
    it('divides it over the lines (25)', () => {
        const [piece, ...others] = splitOutsideRefund(1000, 0, LINES);
        expect(others).toEqual([]);
        expect(piece?.purpose).toBe(RefundPurpose.Order);
        const net = (piece?.lines ?? []).reduce(
            (sum, { netCents }) => sum + netCents,
            0,
        );
        expect(net).toBe(1000);
    });

    it('is a difference first when we owe one', () => {
        expect(
            splitOutsideRefund(1000, 550, LINES).map(
                ({ amountCents, purpose }) => [purpose, amountCents],
            ),
        ).toEqual([
            [RefundPurpose.Difference, 550],
            [RefundPurpose.Order, 450],
        ]);
        expect(splitOutsideRefund(300, 550, LINES)).toHaveLength(1);
    });

    it('keeps the whole amount when less is left on the lines', () => {
        const [piece] = splitOutsideRefund(3000, 0, LINES);
        expect(piece?.amountCents).toBe(3000);
        const net = (piece?.lines ?? []).reduce(
            (sum, { netCents }) => sum + netCents,
            0,
        );
        expect(net).toBe(2500);
    });
});
