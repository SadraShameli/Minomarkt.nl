import { AmountPart, VatClass } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { LedgerService } from '~/modules/ledger/service';

const RATES = [
    { class: VatClass.Low, rate: 900, valid_from: '2019-01-01' },
    { class: VatClass.High, rate: 2100, valid_from: '2012-10-01' },
    { class: VatClass.Low, rate: 1000, valid_from: '2027-01-01' },
];

function makeRow(netCents: number, vatCents: number, part: AmountPart) {
    return {
        part,
        vat_rate: part === AmountPart.Goods ? 900 : 0,
        gross_cents: netCents,
        package_cents: 0,
        coupon_cents: 0,
        points_cents: 0,
        net_cents: netCents,
        base_cents: netCents - vatCents,
        vat_cents: vatCents,
    };
}

function makeLedger(rows: readonly object[] = []): LedgerService {
    const ledger = z
        .instanceof(LedgerService)
        .parse(Object.create(LedgerService.prototype));
    return Object.assign(ledger, {
        listAmountRows: async () => rows,
        listVatRates: async (wanted: { valid_from: { $lte: string } }) =>
            RATES.filter(
                (row) => row.valid_from <= wanted.valid_from.$lte,
            ).toSorted((one, other) =>
                one.valid_from.localeCompare(other.valid_from),
            ),
    });
}

describe('the ledger', () => {
    it.each([
        ['2026-12-31', 900],
        ['2027-01-01', 1000],
        ['2027-06-01', 1000],
    ])('gives the low percentage of %s', async (day, low) => {
        await expect(makeLedger().readRates(day)).resolves.toEqual({
            low,
            high: 2100,
        });
    });

    it('stops at a day without a percentage', async () => {
        await expect(makeLedger().readRates('2015-01-01')).rejects.toThrow(
            'No VAT rate for low on 2015-01-01.',
        );
    });

    it('adds up the rows of an order per part and percentage', async () => {
        const ledger = makeLedger([
            makeRow(2500, 206, AmountPart.Goods),
            makeRow(90, 0, AmountPart.Deposit),
            makeRow(-550, -45, AmountPart.Goods),
        ]);
        const sums = await ledger.readSums('order_1');
        expect(
            sums.map(({ baseCents, netCents, part, vatCents, vatRate }) => ({
                baseCents,
                netCents,
                part,
                vatCents,
                vatRate,
            })),
        ).toEqual([
            {
                baseCents: 1789,
                netCents: 1950,
                part: 'goods',
                vatCents: 161,
                vatRate: 900,
            },
            {
                baseCents: 90,
                netCents: 90,
                part: 'deposit',
                vatCents: 0,
                vatRate: 0,
            },
        ]);
    });

    it.each(['updateAmountRows', 'softDeleteAmountRows', 'restoreAmountRows'])(
        'has no %s',
        (name) => {
            expect(name in LedgerService.prototype).toBe(false);
        },
    );
});
