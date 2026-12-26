import { describe, expect, it } from 'vitest';

import {
    type Discount,
    fixedAmount,
    giveDiscounts,
    type OpenLine,
    type PricedLine,
} from '../src/discounts.ts';

const line = (
    lineId: string,
    pieceCents: number,
    pieces = 1,
): PricedLine => ({
    lineId,
    pieceCents,
    pieces,
    grossCents: pieceCents * pieces,
});

const grill = line('grill', 1245);
const toast = line('toast', 795);
const beers = line('beer', 370, 2);

const percent = (
    percentHundredths: number,
    lineIds: string[],
    maximumPieces: number | null = null,
    code = `percent-${percentHundredths}`,
): Discount => ({
    code,
    kind: 'percent',
    percentHundredths,
    lineIds,
    maximumPieces,
});

const perProduct = (
    amountCents: number,
    lineIds: string[],
    maximumPieces: number | null = null,
): Discount => ({
    code: 'per-product',
    kind: 'per_product',
    amountCents,
    lineIds,
    maximumPieces,
});

const fixed = (amountCents: number, code = 'fixed'): Discount => ({
    code,
    kind: 'fixed',
    amountCents,
});

function given(lines: PricedLine[], discounts: Discount[]) {
    return giveDiscounts(lines, discounts).map(
        ({ code, pieces, centsByLine }) => ({
            code,
            pieces,
            cents: lines.map(({ lineId }) => centsByLine.get(lineId) ?? 0),
        }),
    );
}

describe('conditions of a coupon', () => {
    it('K1: gives nothing on a dish that does not count', () => {
        expect(
            given([grill, line('offer', 649)], [percent(1000, ['grill'])]),
        ).toEqual([{ code: 'percent-1000', pieces: null, cents: [124, 0] }]);
    });

    it('K3 and K4: counts only on the lines that are named', () => {
        const lines = [grill, beers];
        expect(given(lines, [percent(1000, ['beer'])])[0]?.cents).toEqual([
            0, 74,
        ]);
        expect(given(lines, [percent(1000, ['grill'])])[0]?.cents).toEqual([
            124, 0,
        ]);
    });

    it('K5: counts a fixed amount on the whole cart', () => {
        expect(given([grill, beers], [fixed(300)])[0]?.cents).toEqual([
            100, 200,
        ]);
    });

    it('K7: counts a percentage on the dearest pieces', () => {
        const lines = [grill, line('toast', 795, 3)];
        const coupon = percent(1000, ['grill', 'toast'], 2, 'two');
        expect(given(lines, [coupon])).toEqual([
            { code: 'two', pieces: 2, cents: [125, 79] },
        ]);
    });

    it('K8: counts an amount per product on the dearest pieces', () => {
        const lines = [grill, line('fries', 333, 3)];
        const coupon = perProduct(150, ['grill', 'fries'], 2);
        expect(given(lines, [coupon])).toEqual([
            { code: 'per-product', pieces: 2, cents: [150, 150] },
        ]);
    });

    it('K11: takes a coupon with a maximum after one without', () => {
        const lines = [grill, line('toast', 795, 3)];
        const all = ['grill', 'toast'];
        expect(
            given(lines, [
                percent(1000, all, 2, 'two'),
                percent(500, all, null, 'all'),
            ]),
        ).toEqual([
            { code: 'all', pieces: null, cents: [62, 119] },
            { code: 'two', pieces: 2, cents: [119, 75] },
        ]);
    });

    it('does not use up the maximum on a line without anything left', () => {
        const all = ['grill', 'toast'];
        const [, second] = given(
            [grill, toast],
            [perProduct(1245, ['grill']), percent(1000, all, 1)],
        );
        expect(second).toEqual({
            code: 'percent-1000',
            pieces: 1,
            cents: [0, 79],
        });
    });

    it('never gives more than the price of a piece with a maximum', () => {
        const mint = line('mint', 295, 3);
        const coupon = perProduct(350, ['mint'], 2);
        expect(given([mint], [coupon])[0]?.cents).toEqual([590]);
    });
});

describe('order of the discounts', () => {
    it('takes per product, percentages and fixed amounts in turn', () => {
        const lines = [line('grill', 1245, 2)];
        expect(
            given(lines, [
                fixed(300),
                percent(1000, ['grill']),
                perProduct(50, ['grill']),
            ]).map(({ cents }) => cents),
        ).toEqual([[100], [239], [300]]);
    });

    it('keeps the order of adding within one kind', () => {
        const lines = [grill, line('toast', 830)];
        const all = ['grill', 'toast'];
        const ten = percent(1000, all);
        const five = percent(500, all);
        const perCoupon = (discounts: Discount[]) =>
            given(lines, discounts).map(({ cents }) => cents);

        expect(perCoupon([ten, five])).toEqual([
            [124, 83],
            [56, 37],
        ]);
        expect(perCoupon([five, ten])).toEqual([
            [63, 41],
            [119, 78],
        ]);
    });
});

describe('missing cents', () => {
    it('go to the first line when prices are equal', () => {
        const lines = [line('second', 550), line('first', 550)];
        expect(
            given(lines, [percent(1500, ['second', 'first'])])[0]?.cents,
        ).toEqual([83, 82]);
    });

    it('go one per piece, to the dearest first', () => {
        const lines = [
            line('toast', 795),
            line('brown', 830),
            line('fries', 333),
            line('soup', 550),
        ];
        const all = lines.map(({ lineId }) => lineId);
        expect(given(lines, [percent(700, all)])[0]?.cents).toEqual([
            56, 59, 23, 38,
        ]);
    });
});

describe('fixedAmount', () => {
    const open = (
        lineId: string,
        pieceCents: number,
        pieces = 1,
    ): OpenLine => ({
        ...line(lineId, pieceCents, pieces),
        leftCents: pieceCents * pieces,
    });

    it('divides per piece and not by price', () => {
        const lines = [open('wine', 1899), open('fries', 333, 3)];
        expect(fixedAmount(lines, 500)).toEqual([125, 375]);
    });

    it('gives the rest of a cheap line to the others', () => {
        const lines = [open('wine', 1899), open('mint', 295)];
        expect(fixedAmount(lines, 800)).toEqual([505, 295]);
    });

    it('gives less than a cent per piece to the first pieces', () => {
        expect(fixedAmount([open('soup', 550, 4)], 3)).toEqual([3]);
    });

    it('never gives more than there is', () => {
        expect(fixedAmount([open('soup', 550)], 1000)).toEqual([550]);
        expect(fixedAmount([], 1000)).toEqual([]);
    });
});
