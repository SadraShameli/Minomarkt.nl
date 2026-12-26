import { AmountPart } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { depositOf } from '../../../src/workflows/place/save-line-amounts.ts';

const goods = (amount: number, deposit: number) => ({
    amount,
    deposit_in_price_cents: deposit,
    net_cents: 370 * amount,
    part: AmountPart.Goods,
});

describe('depositOf', () => {
    it('counts the deposit inside the price per piece', () => {
        expect(depositOf([goods(6, 15), goods(2, 25), goods(3, 0)])).toBe(140);
    });

    it('counts a deposit that has its own row as it was sold', () => {
        expect(
            depositOf([
                goods(6, 0),
                {
                    amount: 6,
                    deposit_in_price_cents: 0,
                    net_cents: 90,
                    part: AmountPart.Deposit,
                },
            ]),
        ).toBe(90);
    });

    it('is nothing for a line that was removed', () => {
        expect(depositOf([goods(0, 15)])).toBe(0);
    });
});
