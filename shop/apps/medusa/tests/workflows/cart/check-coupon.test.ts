import { readPointsRules } from '@minomarkt/money';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { DepositMode } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { amountsOf } from '../../../src/workflows/cart/apply-amounts.ts';
import {
    checkCoupon,
    CHECKED_COUPONS,
    type Coupon,
    type CouponSituation,
    discountOf,
} from '../../../src/workflows/cart/check-coupon.ts';
import type { CartRow } from '../../../src/workflows/cart/read-cart.ts';
import { requireKnownCodes } from '../../../src/workflows/hooks/promotion-context.ts';
import { readProblem } from '../../../src/lib/problem.ts';
import { cartWith, rowOf } from './shop-cart.ts';

const NOW = new Date('2027-01-09T12:00:00.000Z');
const BEFORE = new Date('2027-01-08T12:00:00.000Z');
const AFTER = new Date('2027-01-10T12:00:00.000Z');

const NO_CONDITIONS: Coupon['rule'] = {
    max_items: null,
    maximum_cents: null,
    minimum_cents: null,
    not_categories: [],
    not_dishes: [],
    not_with_offers: false,
    only_categories: [],
    only_dishes: [],
    stands_alone: false,
    times_in_total: null,
    times_per_person: null,
    welcome_offer: false,
};

function coupon(
    kind: Coupon['kind'],
    value: number,
    rule: Partial<Coupon['rule']> = {},
    changes: Partial<Coupon> = {},
): Coupon {
    return {
        allowedEmails: [],
        code: 'PROEF',
        endsAt: null,
        kind,
        promotionId: 'promo_1',
        rule: { ...NO_CONDITIONS, ...rule },
        startsAt: null,
        value,
        ...changes,
    };
}

const ten = (rule: Partial<Coupon['rule']> = {}, changes = {}) =>
    coupon('percent', 1000, rule, changes);
const threeEuros = (rule: Partial<Coupon['rule']> = {}, changes = {}) =>
    coupon('fixed', 300, rule, changes);

function situation(
    lines: readonly CartRow[],
    changes: Partial<CouponSituation> = {},
): CouponSituation {
    return {
        addresses: [],
        emailKeys: [],
        hasPaidBefore: false,
        lines,
        now: NOW,
        others: [],
        use: { byPerson: 0, inTotal: 0 },
        ...changes,
    };
}

function answer(
    asked: Coupon,
    lines: readonly CartRow[],
    changes: Partial<CouponSituation> = {},
) {
    return checkCoupon(asked, situation(lines, changes));
}

function takenOff(
    lines: readonly CartRow[],
    ...coupons: readonly Coupon[]
): number[] {
    const amounts = amountsOf(
        cartWith(lines),
        coupons.map((asked) => ({
            code: asked.code,
            discount: discountOf(asked, lines),
            problem: null,
            promotionId: asked.promotionId,
        })),
        {
            depositMode: DepositMode.Off,
            points: readPointsRules(PointsSettings.parse({})),
        },
    );
    return coupons.map(
        ({ code }) =>
            amounts.coupons.find((given) => given.code === code)?.cents ?? 0,
    );
}

const grill = rowOf('grill');
const offer = rowOf('toast', 1, { dishCents: 649, isOffer: true });
const beers = rowOf('beer', 2);

describe('the conditions of a coupon, K1 to K11', () => {
    it('K1 gives nothing on an offer', () => {
        const asked = ten({ not_with_offers: true });
        expect(answer(asked, [grill, offer])).toBeNull();
        expect(takenOff([grill, offer], asked)).toEqual([124]);
    });

    it('K2 refuses a fixed amount with an offer in the cart', () => {
        expect(
            answer(threeEuros({ not_with_offers: true }), [grill, offer]),
        ).toEqual({ code: 'coupon_not_on_offer', values: { code: 'PROEF' } });
    });

    it('K3 counts only for the chosen dish', () => {
        const asked = ten({ only_dishes: ['beer'] });
        expect(answer(asked, [grill, beers])).toBeNull();
        expect(takenOff([grill, beers], asked)).toEqual([74]);
    });

    it('K4 counts for all but the excluded dish', () => {
        const asked = ten({ not_dishes: ['beer'] });
        expect(answer(asked, [grill, beers])).toBeNull();
        expect(takenOff([grill, beers], asked)).toEqual([124]);
    });

    it('K5 takes a fixed amount off the whole cart for one chosen dish', () => {
        const asked = threeEuros({ only_dishes: ['beer'] });
        expect(answer(asked, [grill, beers])).toBeNull();
        expect(takenOff([grill, beers], asked)).toEqual([300]);
    });

    it('K6 refuses a fixed amount with an excluded dish', () => {
        expect(
            answer(threeEuros({ not_dishes: ['beer'] }), [grill, beers]),
        ).toEqual({ code: 'coupon_not_for_all', values: { code: 'PROEF' } });
    });

    it('K7 counts the dearest pieces first', () => {
        expect(
            takenOff([grill, rowOf('toast', 3)], ten({ max_items: 2 })),
        ).toEqual([204]);
    });

    it('K8 does the same for an amount per product', () => {
        expect(
            takenOff(
                [grill, rowOf('fries', 3)],
                coupon('per_product', 150, { max_items: 2 }),
            ),
        ).toEqual([300]);
    });

    it('K9 counts exactly the maximum', () => {
        expect(
            answer(ten({ maximum_cents: 1100 }), [rowOf('soup', 2)]),
        ).toBeNull();
    });

    it('K10 refuses above the maximum', () => {
        expect(
            answer(ten({ maximum_cents: 1099 }), [rowOf('soup', 2)]),
        ).toEqual({
            code: 'coupon_maximum',
            values: { amountCents: 1099, code: 'PROEF' },
        });
    });

    it('K11 takes the coupon without a maximum number first', () => {
        const limited = ten({ max_items: 2 }, { code: 'EERST' });
        const five = coupon('percent', 500, {}, { code: 'DAARNA' });
        expect(
            takenOff([grill, rowOf('toast', 3)], limited, five),
        ).toEqual([194, 181]);
    });
});

describe('a refused coupon', () => {
    const lines = [grill];

    it.each([
        [{ startsAt: AFTER }, 'before'],
        [{ endsAt: BEFORE }, 'after'],
        [{ endsAt: NOW }, 'after'],
    ])('with the dates %j is out of time', (dates, moment) => {
        expect(answer(ten({}, dates), lines)).toEqual({
            code: 'coupon_expired',
            values: { code: 'PROEF', moment },
        });
    });

    it('names the minimum, with VAT and choices, before discounts', () => {
        expect(answer(ten({ minimum_cents: 1246 }), lines)).toEqual({
            code: 'coupon_minimum',
            values: { amountCents: 1246, code: 'PROEF' },
        });
        expect(answer(ten({ minimum_cents: 1245 }), lines)).toBeNull();
    });

    it.each([
        [{ times_per_person: 1 }, { byPerson: 1, inTotal: 1 }],
        [{ times_in_total: 5 }, { byPerson: 0, inTotal: 5 }],
    ])('with the limit %j is used up', (rule, use) => {
        expect(answer(ten(rule), lines, { use })?.code).toBe('coupon_used');
    });

    it('is the welcome offer after a paid order', () => {
        const welcome = ten({ welcome_offer: true });
        expect(answer(welcome, lines)).toBeNull();
        expect(answer(welcome, lines, { hasPaidBefore: true })?.code).toBe(
            'coupon_used',
        );
    });

    it('names the coupon that stands alone, whichever came first', () => {
        const alone = ten({ stands_alone: true }, { code: 'ALLEEN' });
        const other = ten();
        const expected = {
            code: 'coupon_stands_alone',
            values: { code: 'ALLEEN' },
        };
        expect(answer(alone, lines)).toBeNull();
        expect(answer(alone, lines, { others: [other] })).toEqual(expected);
        expect(answer(other, lines, { others: [alone] })).toEqual(expected);
        const second = ten({ stands_alone: true }, { code: 'OOK' });
        expect(answer(second, lines, { others: [alone] })).toEqual(expected);
    });

    it('has no dish that counts', () => {
        const wanted = { code: 'coupon_not_for_these' };
        expect(answer(ten({ only_dishes: ['beer'] }), lines)).toMatchObject(
            wanted,
        );
        expect(
            answer(threeEuros({ only_dishes: ['beer'] }), lines),
        ).toMatchObject(wanted);
        expect(answer(ten({ not_dishes: ['grill'] }), lines)).toMatchObject(
            wanted,
        );
        expect(answer(threeEuros(), [])).toMatchObject(wanted);
    });

    it('has only offers', () => {
        expect(answer(ten({ not_with_offers: true }), [offer])?.code).toBe(
            'coupon_not_on_offer',
        );
    });

    it('follows the category of a dish and the one above it', () => {
        const drink = rowOf('beer', 1, { categoryIds: ['drinks', 'cold'] });
        const asked = ten({ only_categories: ['drinks'] });
        expect(answer(asked, [grill])?.code).toBe('coupon_not_for_these');
        expect(answer(asked, [drink])).toBeNull();
        expect(
            answer(threeEuros({ not_categories: ['cold'] }), [grill, drink])
                ?.code,
        ).toBe('coupon_not_for_all');
    });

    it.each([
        ['a percentage', ten],
        ['a fixed amount', threeEuros],
    ])('needs one of each list, with %s', (_kind, make) => {
        const asked = make({
            only_categories: ['drinks'],
            only_dishes: ['grill'],
        });
        const drink = rowOf('beer', 1, { categoryIds: ['drinks'] });
        for (const alone of [grill, drink]) {
            expect(answer(asked, [alone])?.code).toBe('coupon_not_for_these');
        }
        expect(answer(asked, [grill, drink])).toBeNull();
    });

    it('needs a dish of its category that is no offer', () => {
        const asked = ten({
            not_with_offers: true,
            only_categories: ['drinks'],
            only_dishes: ['grill'],
        });
        const onOffer = rowOf('beer', 1, {
            categoryIds: ['drinks'],
            isOffer: true,
        });
        const normal = rowOf('soup', 1, { categoryIds: ['drinks'] });
        expect(answer(asked, [grill, onOffer])?.code).toBe(
            'coupon_not_on_offer',
        );
        expect(answer(asked, [grill, onOffer, normal])).toBeNull();
    });

    it('waits for an address, and then looks at it', () => {
        const allowedEmails = ['*@example.test', 'iemand@example.org', 'hash'];
        const asked = ten({}, { allowedEmails });
        const addressOf = (changes: Partial<CouponSituation>) =>
            answer(asked, lines, changes);
        expect(addressOf({})).toEqual({
            code: 'coupon_email',
            values: { address: 'missing', code: 'PROEF' },
        });
        expect(addressOf({ addresses: ['gast@example.com'] })).toEqual({
            code: 'coupon_email',
            values: { address: 'other', code: 'PROEF' },
        });
        expect(
            addressOf({ addresses: ['gast@example.com', 'gast@example.test'] }),
        ).toBeNull();
        expect(addressOf({ addresses: ['iemand@exampleXorg'] })?.code).toBe(
            'coupon_email',
        );
        expect(
            addressOf({
                addresses: ['gewist@example.com'],
                emailKeys: ['hash'],
            }),
        ).toBeNull();
    });
});

describe('a code that Medusa gets', () => {
    const cart = { id: 'cart_1', promotions: [{ code: 'STAAT' }] };

    function codeOf(input: unknown): string | undefined {
        try {
            requireKnownCodes({ cart, input });
        } catch (error) {
            return readProblem(error)?.code;
        }
        return undefined;
    }

    it('passes when it is on the cart, or without any code', () => {
        expect(codeOf({})).toBeUndefined();
        expect(codeOf({ promo_codes: ['STAAT'] })).toBeUndefined();
    });

    it('is refused when it is new, unless our own workflow checked it', () => {
        const promo_codes = ['STAAT', 'NIEUW'];
        expect(codeOf({ promo_codes })).toBe('not_allowed');
        expect(
            codeOf({
                additional_data: { shop_checked_coupons: 'true' },
                promo_codes,
            }),
        ).toBe('not_allowed');
        expect(
            codeOf({ additional_data: CHECKED_COUPONS, promo_codes }),
        ).toBeUndefined();
    });
});
