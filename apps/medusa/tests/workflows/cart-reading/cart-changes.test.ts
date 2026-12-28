import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { CartSubject } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    changesOf,
    lostCodes,
    missingPoints,
} from '~/workflows/cart-reading/cart-changes';
import type { CheckedCoupon } from '~/workflows/cart/check-coupon';
import { NEW_NOTES } from '~/workflows/cart/read-cart';

const dish = { id: 'toast', name: 'Toast' };
const group = { id: 'sauce', name: 'Saus' };

function coupon(
    code: string,
    problem: ShopProblem | null = null,
): CheckedCoupon {
    return { code, discount: null, problem, promotionId: code };
}

const tooLow: ShopProblem = {
    code: ProblemCode.CouponMinimum,
    values: { amountCents: 1500, code: 'ZOMER' },
};

const waitsForEmail: ShopProblem = {
    code: ProblemCode.CouponEmail,
    values: { address: 'missing', code: 'VRIEND' },
};

describe('the coupons that fell away', () => {
    it('are those that no longer count, without the points', () => {
        expect(
            lostCodes(
                ['ZOMER', 'points', 'VRIEND', 'HERFST', 'WEG'],
                [
                    coupon('ZOMER', tooLow),
                    coupon('VRIEND', waitsForEmail),
                    coupon('HERFST'),
                ],
            ),
        ).toEqual(['ZOMER', 'WEG']);
    });

    it('are named with their reason', () => {
        expect(
            changesOf({ lines: [], packages: [] }, [
                coupon('ZOMER', tooLow),
                coupon('WEG'),
            ]),
        ).toEqual([
            { subject: CartSubject.Coupon, name: 'ZOMER', problem: tooLow },
        ]);
    });
});

it('names points that were wanted and could not come along', () => {
    const notes = { ...NEW_NOTES, discountOrder: ['points'] };
    expect(missingPoints(notes, 20)).toEqual([
        {
            subject: CartSubject.Points,
            name: 'points',
            problem: {
                code: ProblemCode.PointsTooFew,
                values: { balance: 20 },
            },
        },
    ]);
    expect(missingPoints({ ...notes, pointsWanted: 100 }, 20)).toEqual([]);
    expect(missingPoints(NEW_NOTES, 20)).toEqual([]);
});

describe('what is gone from the menu', () => {
    const gone: ShopProblem = {
        code: ProblemCode.DishGone,
        values: { dish },
    };
    const choiceOff: ShopProblem = {
        code: ProblemCode.ChoiceOff,
        values: { choice: { id: 'garlic', name: 'Knoflooksaus' }, dish, group },
    };
    const mustChoose: ShopProblem = {
        code: ProblemCode.ChoiceRequired,
        values: { dish, group },
    };
    const packageGone: ShopProblem = {
        code: ProblemCode.PackageGone,
        values: {},
    };

    it('is named per dish, choice and package', () => {
        expect(
            changesOf(
                {
                    lines: [
                        { name: 'Toast', problems: [gone] },
                        { name: 'Toast', problems: [choiceOff] },
                    ],
                    packages: [
                        {
                            lines: [{ name: 'Toast', problems: [mustChoose] }],
                            name: 'Lunchpakket',
                            problems: [packageGone],
                        },
                    ],
                },
                [],
            ).map(({ name, subject }) => [subject, name]),
        ).toEqual([
            [CartSubject.Dish, 'Toast'],
            [CartSubject.Choice, 'Knoflooksaus'],
            [CartSubject.Choice, 'Saus'],
            [CartSubject.Package, 'Lunchpakket'],
        ]);
    });

    it('is not a dish that is only off or short of stock', () => {
        const problems: ShopProblem[] = [
            { code: ProblemCode.DishOff, values: { dish } },
            {
                code: ProblemCode.NotEnoughStock,
                values: { item: dish, left: 1 },
            },
        ];
        expect(
            changesOf(
                { lines: [{ name: 'Toast', problems }], packages: [] },
                [],
            ),
        ).toEqual([]);
    });
});
