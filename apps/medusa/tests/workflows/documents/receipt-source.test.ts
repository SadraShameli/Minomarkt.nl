import {
    AmountPart,
    AmountRowKind,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { ratesOfDifference } from '~/workflows/documents/receipt-source';

type Refund = Parameters<typeof ratesOfDifference>[0];
type Row = Parameters<typeof ratesOfDifference>[2][number];

function changeRow(
    changeId: string,
    netCents: number,
    vatCents: number,
    vatRate = 900,
): Row {
    return {
        kind: AmountRowKind.Change,
        source_id: changeId,
        part: AmountPart.Goods,
        vat_rate: vatRate,
        gross_cents: netCents,
        package_cents: 0,
        coupon_cents: 0,
        points_cents: 0,
        net_cents: netCents,
        base_cents: netCents - vatCents,
        vat_cents: vatCents,
    } as Row;
}

function refund(id: string, amountCents: number, minute: number): Refund {
    return {
        id,
        amount_cents: amountCents,
        change_id: 'change',
        purpose: RefundPurpose.Difference,
        requested_at: new Date(Date.UTC(2027, 0, 9, 12, minute)),
        state: RefundState.Done,
    } as Refund;
}

function totals(rates: ReturnType<typeof ratesOfDifference>) {
    return rates.map(({ netCents, vatCents, vatRate }) => [
        vatRate,
        netCents,
        vatCents,
    ]);
}

describe('the refund of a difference', () => {
    it('has the amounts of its change', () => {
        const only = refund('one', 1090, 0);
        expect(
            totals(
                ratesOfDifference(
                    only,
                    [only],
                    [changeRow('change', -1090, -90)],
                ),
            ),
        ).toEqual([[900, 1090, 90]]);
    });

    it('takes off what the same change added', () => {
        const only = refund('one', 848, 0);
        const rows = [
            changeRow('change', -1090, -90),
            changeRow('change', 242, 42, 2100),
        ];
        expect(totals(ratesOfDifference(only, [only], rows))).toEqual([
            [900, 1090, 90],
            [2100, -242, -42],
        ]);
    });

    it('is divided to the cent when two payments go back', () => {
        const first = refund('one', 333, 0);
        const second = refund('two', 757, 1);
        const rows = [changeRow('change', -1090, -90)];
        const both = [first, second].map(
            (one) => ratesOfDifference(one, [first, second], rows)[0],
        );
        expect(both.map((rate) => rate?.netCents)).toEqual([333, 757]);
        expect(both.reduce((sum, rate) => sum + (rate?.vatCents ?? 0), 0)).toBe(
            90,
        );
    });

    it('does not count a refund that failed', () => {
        const failed = {
            ...refund('one', 1090, 0),
            state: RefundState.Failed,
        };
        const again = refund('two', 1090, 1);
        expect(
            totals(
                ratesOfDifference(
                    again,
                    [failed, again],
                    [changeRow('change', -1090, -90)],
                ),
            ),
        ).toEqual([[900, 1090, 90]]);
    });
});
