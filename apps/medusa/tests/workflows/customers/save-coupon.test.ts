import {
    ApplicationMethodAllocation,
    ApplicationMethodType,
} from '@medusajs/framework/utils';
import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { readProblem } from '~/lib/problem';
import { kindOf } from '~/workflows/cart/check-coupon';
import { changedCouponFields } from '~/workflows/customers/check-coupon-change';
import { CouponInput } from '~/workflows/customers/coupon-input';
import { couponLines } from '~/workflows/customers/coupon-lines';
import {
    toCouponInput,
    unknownFieldsOf,
} from '~/workflows/customers/medusa-coupon';
import { methodOf } from '~/workflows/customers/save-coupon';

vi.mock('~/workflows/access/log-action', () => ({
    logAction: vi.fn(),
}));

const CONDITIONS = {
    allowedEmails: [],
    maximumCents: null,
    maximumPieces: null,
    minimumCents: 1500,
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: true,
    timesInTotal: null,
    timesPerPerson: 1,
};

const COUPON = {
    code: 'verzonnen10',
    conditions: CONDITIONS,
    discount: { kind: DiscountKind.Percent, percentHundredths: 1000 },
    endsOn: null,
    startsOn: null,
};

const FIXED = { amountCents: 500, kind: DiscountKind.Fixed };

function faultsOf(changes: Record<string, unknown>): string[] {
    const result = CouponInput.safeParse({ ...COUPON, ...changes });
    return result.success
        ? []
        : result.error.issues.map(({ path }) => path.join('.'));
}

function withConditions(changes: Record<string, unknown>) {
    return { conditions: { ...CONDITIONS, ...changes } };
}

describe('the fields of a coupon', () => {
    it('makes one kind of capitals', () => {
        expect(CouponInput.parse(COUPON).code).toBe('VERZONNEN10');
    });

    it.each([
        ['code', { code: 'ab' }],
        ['code', { code: '-abc' }],
        ['code', { code: 'a'.repeat(33) }],
        ['code', { code: 'met spatie' }],
        ['code', { code: 'Points' }],
        [
            'discount.percentHundredths',
            { discount: { kind: DiscountKind.Percent, percentHundredths: 0 } },
        ],
        [
            'discount.percentHundredths',
            {
                discount: {
                    kind: DiscountKind.Percent,
                    percentHundredths: 10_001,
                },
            },
        ],
        ['discount.amountCents', { discount: { ...FIXED, amountCents: 0 } }],
        ['conditions.minimumCents', withConditions({ minimumCents: 0 })],
        ['conditions.maximumCents', withConditions({ maximumCents: 1499 })],
        [
            'conditions.maximumPieces',
            { discount: FIXED, ...withConditions({ maximumPieces: 2 }) },
        ],
        [
            'conditions.allowedEmails.1',
            withConditions({ allowedEmails: ['a@example.test', 'geen'] }),
        ],
        ['endsOn', { endsOn: '2027-01-01', startsOn: '2027-01-02' }],
    ])('refuses a wrong value at %s', (field, changes) => {
        expect(faultsOf(changes)).toEqual([field]);
    });

    it('takes an ending and the key of an erased address', () => {
        expect(
            faultsOf(
                withConditions({
                    allowedEmails: ['*@example.test', 'a'.repeat(64)],
                }),
            ),
        ).toEqual([]);
    });
});

describe('what Medusa gets', () => {
    it.each([
        { kind: DiscountKind.Percent, percentHundredths: 1050 } as const,
        { amountCents: 500, kind: DiscountKind.Fixed } as const,
        { amountCents: 150, kind: DiscountKind.PerProduct } as const,
    ])('is read back as the same discount: %j', (discount) => {
        const method = methodOf(discount);
        expect(
            kindOf({
                allocation: z
                    .enum(ApplicationMethodAllocation)
                    .nullable()
                    .parse(method.allocation ?? null),
                type: z.enum(ApplicationMethodType).parse(method.type),
                value: Number(method.value),
            }),
        ).toBe(discount.kind);
    });
});

describe('the question', () => {
    it('names every condition', () => {
        const coupon = CouponInput.parse({
            ...COUPON,
            conditions: {
                ...CONDITIONS,
                allowedEmails: ['a@example.test', 'b'.repeat(64)],
                notWithOffers: true,
                onlyCategoryIds: ['pcat_pizza'],
            },
            endsOn: '2027-01-09',
        });
        const lines = couponLines(
            coupon,
            new Map([['pcat_pizza', "Pizza's"]]),
        ).map((line) => line.replaceAll('\u00A0', ' '));
        expect(lines).toEqual([
            'Code: VERZONNEN10.',
            'Korting: 10%.',
            'Minimaal bestelbedrag: €15,00.',
            'Niet met aanbiedingen.',
            "Alleen voor: Pizza's.",
            'Alleen voor deze e-mailadressen: a@example.test, 1 gewist adres.',
            'Keer per persoon: 1.',
            'Geldig tot en met: zaterdag 9 januari 2027.',
            'Niet samen met andere codes.',
        ]);
    });

    it('knows what changed', () => {
        const before = CouponInput.parse(COUPON);
        expect(
            changedCouponFields(before, {
                ...before,
                conditions: { ...before.conditions, timesInTotal: 50 },
                note: 'Verzonnen',
            }).toSorted(),
        ).toEqual(['conditions.timesInTotal', 'note']);
    });
});

describe("Medusa's own address", () => {
    const method = {
        allocation: ApplicationMethodAllocation.ACROSS,
        currency_code: 'eur',
        target_type: 'items',
        type: ApplicationMethodType.PERCENTAGE,
        value: 10,
    };

    it('names every field that we do not know', () => {
        expect(
            unknownFieldsOf({
                application_method: { ...method, max_quantity: 3 },
                code: 'VERZONNEN10',
                is_automatic: true,
                limit: 5,
                rules: [],
            }),
        ).toEqual(['is_automatic', 'limit', 'application_method.max_quantity']);
    });

    it('keeps the conditions of a stored coupon', () => {
        const stored = CouponInput.parse(COUPON);
        expect(toCouponInput({ code: 'ANDERS10' }, stored)).toEqual({
            ...stored,
            code: 'ANDERS10',
        });
    });

    it('refuses a value with too many decimals', () => {
        let problem = null;
        try {
            toCouponInput(
                {
                    application_method: { ...method, value: 1.234 },
                    code: 'VERZONNEN10',
                },
                null,
            );
        } catch (error) {
            problem = readProblem(error);
        }
        expect(problem?.code).toBe(ProblemCode.DetailsMissing);
    });
});
