import type { MedusaContainer } from '@medusajs/framework/types';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import coupons from '../../../src/scripts/shop/coupons.ts';

const { carryOut, readCoupons, requirePossible } = vi.hoisted(() => ({
    carryOut: vi.fn(),
    readCoupons: vi.fn(),
    requirePossible: vi.fn(),
}));

vi.mock('../../../src/workflows/customers/start-coupon.ts', () => ({
    carryOut,
}));
vi.mock(
    '../../../src/workflows/customers/check-coupon-change.ts',
    async (load) => ({
        ...(await load<
            typeof import('../../../src/workflows/customers/check-coupon-change.ts')
        >()),
        readCouponNames: async () => new Map(),
        requirePossible,
    }),
);
vi.mock('../../../src/workflows/customers/read/coupons.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/workflows/customers/read/coupons.ts')
    >()),
    readCoupons,
}));

const context = { page: 1, person: null, scope: {} as MedusaContainer };
const { list, make } = coupons.works;

function look(words: object) {
    if (!make?.changes) {
        throw new Error('This command changes something.');
    }
    return make.test(context, { code: 'zomer10', ...words });
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('coupons make', () => {
    it.each([
        [{ amount: '10', kind: 'percent' }, 'Korting: 10%.'],
        [{ amount: '7,5%', kind: 'percent' }, 'Korting: 7,5%.'],
        [{ amount: '7,50', kind: 'fixed' }, 'op de hele bestelling.'],
    ])('reads %j', async (words, text) => {
        expect(await look(words)).toEqual({
            lines: expect.arrayContaining([
                'Code: ZOMER10.',
                expect.stringContaining(text),
            ]),
        });
        expect(carryOut).not.toHaveBeenCalled();
    });

    it.each([
        { amount: '10%', kind: 'fixed' },
        { amount: 'veel', kind: 'percent' },
        { amount: '10', kind: 'per_product' },
        { amount: '10', kind: 'percent', limit: 'tien' },
        { amount: '10', kind: 'percent', until: '31-02-2027' },
        { amount: '10', color: 'red', kind: 'percent' },
    ])('refuses %j', (words) => {
        expect(
            make?.input.safeParse({ code: 'ZOMER10', ...words }).success,
        ).toBe(false);
    });

    it('is the owner’s', () => {
        expect(make?.action).toBe(StaffAction.CouponMake);
    });
});

describe('coupons list', () => {
    it('counts the addresses and never shows them', async () => {
        readCoupons.mockResolvedValue({
            coupons: [
                {
                    coupon: {
                        code: 'NOOR',
                        conditions: {
                            allowedEmails: ['noor@example.test'],
                            maximumCents: null,
                            maximumPieces: null,
                            minimumCents: null,
                            notCategoryIds: [],
                            notDishIds: [],
                            notWithOffers: false,
                            onlyCategoryIds: [],
                            onlyDishIds: [],
                            standsAlone: true,
                            timesInTotal: null,
                            timesPerPerson: null,
                        },
                        endsOn: null,
                        note: 'Voor noor@example.test',
                        startsOn: null,
                    },
                    discount: '10%',
                    isWelcomeNow: false,
                    state: 'active',
                    used: 2,
                },
            ],
            total: 1,
        });
        const answer = await list?.run(context, {});
        expect(answer).toEqual({
            rows: [
                {
                    'alleen voor zoveel adressen': 1,
                    code: 'NOOR',
                    gebruikt: 2,
                    korting: '10%',
                    staat: 'Actief',
                    voorwaarden: 'Niet samen met andere codes.',
                    welkomstaanbieding: false,
                },
            ],
        });
        expect(JSON.stringify(answer)).not.toContain('@');
    });
});
