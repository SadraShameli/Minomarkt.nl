import { asValue } from '@medusajs/framework/awilix';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
} from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { checkWithRemembered } from '../../../src/workflows/cart/apply-remembered.ts';
import type { CheckedCoupon } from '../../../src/workflows/cart/check-coupon.ts';
import { NEW_NOTES } from '../../../src/workflows/cart/read-cart.ts';
import { notesWithout } from '../../../src/workflows/cart/remove-coupon.ts';
import { cartWith, rowOf } from './shop-cart.ts';

const { refusedCodes, welcome } = vi.hoisted(() => ({
    refusedCodes: new Set<string>(),
    welcome: { enabled: true, promotionId: 'promo_welcome' },
}));

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => welcome,
}));

vi.mock(
    import('../../../src/workflows/cart/check-coupon.ts'),
    async (importOriginal) => ({
        ...(await importOriginal()),
        checkCoupons: async (_scope, _cart, codes) =>
            codes.map(
                (code): CheckedCoupon => ({
                    code,
                    discount: null,
                    problem: refusedCodes.has(code)
                        ? { code: 'coupon_used', values: { code } }
                        : null,
                    promotionId: `promo_${code}`,
                }),
            ),
    }),
);

const scope = createMedusaContainer();
scope.register(
    ContainerRegistrationKeys.QUERY,
    asValue({ graph: async () => ({ data: [{ code: 'WELKOM' }] }) }),
);

async function countingCodes(
    codes: readonly string[],
    rememberedWelcome = true,
    notes: Partial<typeof NEW_NOTES> = {},
): Promise<string[]> {
    const cart = cartWith([rowOf('grill')], {
        customer: { email: null, id: 'cus_1' },
        notes: { ...NEW_NOTES, rememberedWelcome, ...notes },
    });
    const checked = await checkWithRemembered(scope, cart, codes);
    return checked.flatMap(({ code, problem }) =>
        problem === null ? [code] : [],
    );
}

beforeEach(() => {
    refusedCodes.clear();
    welcome.enabled = true;
});

describe('the remembered welcome offer', () => {
    it('comes by itself, and goes while it does not qualify', async () => {
        await expect(countingCodes([])).resolves.toEqual(['WELKOM']);
        refusedCodes.add('WELKOM');
        await expect(countingCodes(['WELKOM'])).resolves.toEqual([]);
    });

    it('gives way to a coupon of the customer', async () => {
        await expect(countingCodes(['WELKOM', 'EIGEN'])).resolves.toEqual([
            'EIGEN',
        ]);
    });

    it('counts as any other coupon once it is on the cart', async () => {
        const discountOrder = ['WELKOM'];
        await expect(
            countingCodes(['EIGEN'], true, { discountOrder }),
        ).resolves.toEqual(['EIGEN', 'WELKOM']);
        await expect(
            countingCodes([], true, { discountOrder, pointsWanted: 100 }),
        ).resolves.toEqual(['WELKOM']);
    });

    it('does not come by itself next to points', async () => {
        await expect(
            countingCodes([], true, { pointsWanted: 100 }),
        ).resolves.toEqual([]);
    });

    it('comes back when the own coupon does not count', async () => {
        refusedCodes.add('EIGEN');
        await expect(countingCodes(['EIGEN'])).resolves.toEqual(['WELKOM']);
    });

    it('is not there when nobody remembered it or it is off', async () => {
        await expect(countingCodes([], false)).resolves.toEqual([]);
        welcome.enabled = false;
        await expect(countingCodes([])).resolves.toEqual([]);
    });
});

describe('a coupon that the customer removes', () => {
    it('does not come back with a removed line', () => {
        const removed = {
            coupons: ['TIEN', 'points'],
            key: 'line_1',
            lines: [
                {
                    choices: [],
                    dishId: 'soup',
                    package: null,
                    pieces: 1,
                    position: 0,
                },
            ],
            position: 0,
            removedAt: '2027-01-09T12:00:00.000Z',
        };
        expect(
            notesWithout(
                {
                    ...NEW_NOTES,
                    discountOrder: ['points', 'TIEN'],
                    removedLines: [removed],
                },
                'TIEN',
            ),
        ).toEqual({
            discountOrder: ['points'],
            removedLines: [{ ...removed, coupons: ['points'] }],
        });
    });
});
