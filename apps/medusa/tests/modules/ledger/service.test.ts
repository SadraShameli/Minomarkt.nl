import { VatClass } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { LedgerService } from '~/modules/ledger/service';

const RATES = [
    { class: VatClass.Low, rate: 900, valid_from: '2019-01-01' },
    { class: VatClass.High, rate: 2100, valid_from: '2012-10-01' },
    { class: VatClass.Low, rate: 1000, valid_from: '2027-01-01' },
];

function makeLedger(): LedgerService {
    const ledger = z
        .instanceof(LedgerService)
        .parse(Object.create(LedgerService.prototype));
    return Object.assign(ledger, {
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
});
