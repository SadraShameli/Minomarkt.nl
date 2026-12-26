import { DiscountKind } from '@minomarkt/money';
import { describe, expect, it } from 'vitest';

import {
    couponOf,
    EMPTY_COUPON,
    fieldOfFault,
    valuesOf,
    wrongFields,
} from '../../../../src/admin/components/coupons/form-values.ts';
import { CouponInput } from '../../../../src/workflows/customers/coupon-input.ts';

const EVERY_CONDITION = CouponInput.parse({
    code: 'VERZONNEN10',
    conditions: {
        allowedEmails: ['*@example.test', 'a'.repeat(64)],
        maximumCents: 5050,
        maximumPieces: 3,
        minimumCents: 1500,
        notCategoryIds: ['pcat_1'],
        notDishIds: ['prod_1'],
        notWithOffers: true,
        onlyCategoryIds: ['pcat_2'],
        onlyDishIds: ['prod_2'],
        standsAlone: true,
        timesInTotal: 50,
        timesPerPerson: 1,
    },
    discount: { kind: DiscountKind.Percent, percentHundredths: 1050 },
    endsOn: '2027-02-01',
    isWelcome: true,
    note: 'Verzonnen',
    startsOn: '2027-01-09',
});

describe('the form of a coupon', () => {
    it('reads back every condition as it was filled in', () => {
        expect(couponOf(valuesOf(EVERY_CONDITION))).toEqual(EVERY_CONDITION);
    });

    it('sends what the server accepts', () => {
        const coupon = couponOf({
            ...EMPTY_COUPON,
            amount: '10',
            code: 'welkom10',
            emails: 'Noor@example.test, *@example.test',
            minimum: '15',
            standsAlone: true,
            timesPerPerson: '1',
        });
        expect(CouponInput.parse(coupon)).toMatchObject({
            code: 'WELKOM10',
            conditions: {
                allowedEmails: ['noor@example.test', '*@example.test'],
                minimumCents: 1500,
            },
            discount: { kind: DiscountKind.Percent, percentHundredths: 1000 },
        });
    });

    it('sends no maximum number of pieces with a fixed amount', () => {
        const values = {
            ...EMPTY_COUPON,
            amount: '5',
            kind: DiscountKind.Fixed,
            maximumPieces: '3',
        };
        expect(couponOf(values).conditions.maximumPieces).toBeNull();
    });

    it('names each wrong field', () => {
        expect(
            wrongFields({
                ...EMPTY_COUPON,
                amount: '0',
                maximumPieces: '1,5',
                minimum: 'veel',
            }),
        ).toEqual(['code', 'amount', 'minimum', 'maximumPieces']);
    });

    it.each([
        ['code', 'code'],
        ['coupon.code', 'code'],
        ['discount.percentHundredths', 'amount'],
        ['conditions.allowedEmails.1', 'emails'],
        ['conditions.onlyDishIds', 'onlyChoices'],
        ['conditions.notCategoryIds', 'notChoices'],
        ['unknown', null],
    ])('puts the fault %s at its field', (path, field) => {
        expect(fieldOfFault(path)).toBe(field);
    });
});
