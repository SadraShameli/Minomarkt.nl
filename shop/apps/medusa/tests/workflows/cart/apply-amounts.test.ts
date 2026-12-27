import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { readPointsRules } from '@minomarkt/money';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    adjustmentsOf,
    type AmountSettings,
    amountsOf,
    changedPrices,
    discountOrderOf,
    undoAmounts,
    type WrittenAmounts,
} from '../../../src/workflows/cart/apply-amounts.ts';
import type { CheckedCoupon } from '../../../src/workflows/cart/check-coupon.ts';
import { NEW_NOTES } from '../../../src/workflows/cart/read-cart.ts';
import { cartWith, rowOf } from './shop-cart.ts';

const SETTINGS: AmountSettings = {
    depositMode: DepositMode.Off,
    points: readPointsRules(PointsSettings.parse({})),
};

const CUSTOMER = { email: 'gast@example.test', id: 'cus_1' };

function fixed(code: string, amountCents: number): CheckedCoupon {
    return {
        code,
        discount: { code, kind: 'fixed', amountCents },
        problem: null,
        promotionId: `promo_${code}`,
    };
}

function percent(
    code: string,
    percentHundredths: number,
    lineIds: readonly string[],
): CheckedCoupon {
    return {
        code,
        discount: {
            code,
            kind: 'percent',
            percentHundredths,
            lineIds,
            maximumPieces: null,
        },
        problem: null,
        promotionId: `promo_${code}`,
    };
}

function refused(code: string): CheckedCoupon {
    return {
        code,
        discount: null,
        problem: { code: 'coupon_used', values: { code } },
        promotionId: `promo_${code}`,
    };
}

describe('the order of discounts', () => {
    it('keeps the order of adding and forgets what no longer counts', () => {
        const cart = cartWith([rowOf('grill')], {
            customer: CUSTOMER,
            notes: {
                ...NEW_NOTES,
                discountOrder: ['old', 'points', 'b', 'a'],
                pointsWanted: 60,
            },
        });
        expect(
            discountOrderOf(cart, [
                fixed('a', 100),
                fixed('b', 100),
                fixed('new', 100),
                refused('old'),
            ]),
        ).toEqual(['points', 'b', 'a', 'new']);
    });

    it('keeps a coupon that waits for an address, without a discount', () => {
        const waiting: CheckedCoupon = {
            code: 'wait',
            discount: null,
            problem: {
                code: 'coupon_email',
                values: { address: 'missing', code: 'wait' },
            },
            promotionId: 'promo_wait',
        };
        const cart = cartWith([rowOf('soup')], {
            notes: { ...NEW_NOTES, discountOrder: ['wait'] },
        });
        expect(discountOrderOf(cart, [waiting])).toEqual(['wait']);
        expect(amountsOf(cart, [waiting], SETTINGS).total.netCents).toBe(550);
    });

    it('has no points for a guest', () => {
        const cart = cartWith([rowOf('grill')], {
            notes: {
                ...NEW_NOTES,
                discountOrder: ['points'],
                pointsWanted: 60,
            },
        });
        expect(discountOrderOf(cart, [])).toEqual([]);
    });
});

describe('the amounts of a cart', () => {
    it('counts the price of a dish with its choices', () => {
        const choices = [
            {
                choiceId: 'truffle',
                groupId: 'sauce',
                groupTitle: 'Sauce',
                label: 'Truffle',
                priceCents: 200,
            },
        ];
        const cart = cartWith([rowOf('grill', 1, { choices }), rowOf('fries', 3)]);
        expect(amountsOf(cart, [], SETTINGS).total.netCents).toBe(2444);
    });

    it('takes a percentage before a fixed amount', () => {
        const cart = cartWith([rowOf('grill'), rowOf('soup')]);
        const { coupons, total } = amountsOf(
            cart,
            [
                fixed('three', 300),
                percent('ten', 1000, ['line_grill', 'line_soup']),
            ],
            SETTINGS,
        );
        expect(coupons.map(({ cents, code }) => [code, cents])).toEqual([
            ['ten', 179],
            ['three', 300],
        ]);
        expect(total.netCents).toBe(1316);
    });

    it('gives nothing for a refused coupon', () => {
        const cart = cartWith([rowOf('soup')]);
        expect(amountsOf(cart, [refused('old')], SETTINGS).total.netCents).toBe(
            550,
        );
    });

    it('takes points off for a customer', () => {
        const cart = cartWith([rowOf('grill')], {
            customer: CUSTOMER,
            notes: { ...NEW_NOTES, pointsWanted: 60 },
        });
        const amounts = amountsOf(cart, [], SETTINGS);
        expect(amounts.total.pointsCents).toBe(300);
        expect(amounts.pointsSpent).toBe(60);
    });

    it('counts a package by the contents saved on its lines', () => {
        const copy = {
            items: [
                { dishId: 'grill', pieces: 1 },
                { dishId: 'soup', pieces: 1 },
            ],
            key: 'copy_1',
            name: 'Voorbeeld',
            packageId: 'pack_1',
            pieces: 1,
            price: { rule: PriceRule.Percent, percentHundredths: 1000 },
        };
        const grill = rowOf('grill', 1, {
            package: { ...copy, itemId: 'item_grill' },
        });
        const soup = rowOf('soup', 1, {
            package: { ...copy, itemId: 'item_soup' },
        });
        expect(
            amountsOf(cartWith([grill, soup]), [], SETTINGS).packages,
        ).toEqual([{ key: 'copy_1', savingCents: 180 }]);
        expect(
            amountsOf(cartWith([grill]), [], SETTINGS).packages,
        ).toEqual([{ key: 'copy_1', savingCents: 0 }]);
        const lost = amountsOf(
            cartWith([grill, soup], { lostPackageKeys: ['copy_1'] }),
            [],
            SETTINGS,
        );
        expect(lost.packages).toEqual([{ key: 'copy_1', savingCents: 0 }]);
        expect(lost.total.netCents).toBe(1795);
    });

    it('stops for a dish without a VAT line', () => {
        const cart = cartWith([rowOf('soup', 1, { vatRate: null })]);
        expect(() => amountsOf(cart, [], SETTINGS)).toThrow('no VAT line');
    });
});

describe("the lines of Medusa's discounts", () => {
    it('are whole cents with VAT, and only a coupon has a code', () => {
        const cart = cartWith([rowOf('grill', 1, { depositCents: 15 })], {
            customer: CUSTOMER,
            notes: {
                ...NEW_NOTES,
                discountOrder: ['three', 'points'],
                pointsWanted: 60,
            },
        });
        const coupons = [fixed('three', 300)];
        const amounts = amountsOf(cart, coupons, {
            ...SETTINGS,
            depositMode: DepositMode.Separate,
        });
        expect(adjustmentsOf(amounts, coupons)).toEqual([
            {
                amount: '3.00',
                code: 'three',
                is_tax_inclusive: true,
                item_id: 'line_grill',
                promotion_id: 'promo_three',
            },
            {
                amount: '3.00',
                description: 'Punten',
                is_tax_inclusive: true,
                item_id: 'line_grill',
            },
        ]);
    });
});

describe('a line with another price than today', () => {
    it('is found by its price, its choices and the marks of Medusa', () => {
        const same = rowOf('grill');
        const dearer = rowOf('soup', 1, { dishCents: 575 });
        const withoutVat = rowOf('fries', 1, {
            saved: { ...rowOf('fries').saved, isTaxInclusive: false },
        });
        const saved = {
            choiceId: 'c',
            groupId: 'g',
            groupTitle: 'G',
            label: 'C',
            priceCents: 100,
        };
        const moved = rowOf('toast', 1, {
            choices: [{ ...saved, priceCents: 50 }],
            dishCents: 845,
            saved: {
                ...rowOf('toast').saved,
                choices: [saved],
                unitPrice: 8.95,
            },
        });
        expect(changedPrices([same, dearer, withoutVat, moved])).toEqual([
            dearer,
            withoutVat,
            moved,
        ]);
    });

    it('is found by another price rule of its package', () => {
        const copy = {
            itemId: 'item_grill',
            items: [{ dishId: 'grill', pieces: 1 }],
            key: 'copy_1',
            name: 'Voorbeeld',
            packageId: 'pack_1',
            pieces: 1,
            price: { discountCents: 200, rule: PriceRule.FixedDiscount },
        };
        const same = rowOf('grill', 1, { package: copy });
        const cheaper = {
            ...same,
            package: {
                ...copy,
                price: { discountCents: 300, rule: PriceRule.FixedDiscount },
            },
        };
        const other = {
            ...same,
            package: {
                ...copy,
                price: { percentHundredths: 1000, rule: PriceRule.Percent },
            },
        };
        expect(changedPrices([same, cheaper, other])).toEqual([
            cheaper,
            other,
        ]);
    });
});

describe('taking the amounts back', () => {
    const service = {
        listCarts: vi.fn(),
        listLineItems: vi.fn(),
        restoreLineItemAdjustments: vi.fn(),
        softDeleteLineItemAdjustments: vi.fn(),
        updateCarts: vi.fn(),
        updateLineItems: vi.fn(),
    };
    const written: WrittenAmounts = {
        addedAdjustments: ['adj_new'],
        cartId: 'cart_1',
        deposit: null,
        discountOrder: { after: ['a'], before: ['a', 'b'] },
        links: [],
        prices: [
            {
                id: 'line_soup',
                saved: rowOf('soup').saved,
                writtenCents: 575,
            },
        ],
        removedAdjustments: ['adj_points'],
    };
    let scope: MedusaContainer;

    beforeEach(() => {
        Object.values(service).forEach((work) => work.mockReset());
        scope = createMedusaContainer();
        scope.register(Modules.CART, asValue(service));
    });

    function stands(unitPrice: number, discountOrder: string[]): void {
        service.listLineItems.mockResolvedValue([
            { id: 'line_soup', unit_price: unitPrice },
        ]);
        service.listCarts.mockResolvedValue([
            { metadata: { shop: { ...NEW_NOTES, discountOrder } } },
        ]);
    }

    it('takes back only its own work', async () => {
        stands(5.75, ['a']);
        await undoAmounts(scope, written);
        expect(service.softDeleteLineItemAdjustments).toHaveBeenCalledWith([
            'adj_new',
        ]);
        expect(service.restoreLineItemAdjustments).toHaveBeenCalledWith([
            'adj_points',
        ]);
        expect(service.updateLineItems).toHaveBeenCalledOnce();
        expect(service.updateCarts).toHaveBeenCalledWith('cart_1', {
            metadata: { shop: { ...NEW_NOTES, discountOrder: ['a', 'b'] } },
        });
    });

    it('leaves what Medusa has already put back', async () => {
        stands(5.5, ['b']);
        await undoAmounts(scope, written);
        expect(service.updateLineItems).not.toHaveBeenCalled();
        expect(service.updateCarts).not.toHaveBeenCalled();
    });
});
