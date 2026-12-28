import {
    CouponAddress,
    DetailFault,
    ProblemCode,
} from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale } from '@minomarkt/shared/values/locale';
import { WayToPay } from '@minomarkt/shared/values/order';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    askForOrder,
    cartFaults,
    changesTimes,
    contentOf,
    noAnswerText,
    type OrderAnswer,
    shownRefusal,
} from '~/features/checkout/place-order';

import { EXAMPLE_CART } from './example-cart';

const DUTCH = shopWordsIn(Locale.Dutch);
const CHECKOUT = translatorIn(Locale.Dutch, 'checkout');

const SENT = {
    agreedChanges: [],
    cardToken: null,
    expectedTotalCents: 2100,
    key: 'one-key-per-page',
    method: null,
    pickup: { day: '2027-01-13', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
    way: WayToPay.Cash,
} as const;

const PLACED: OrderAnswer = {
    next: '/afrekenen/bestelling-ontvangen/1/?code=abc',
};
const BUSY: ShopProblem = { code: ProblemCode.Busy, values: {} };
const NO_ANSWER: OrderAnswer = { kept: undefined, problem: BUSY };
const DISH = { id: 'dish_1', name: 'Kapsalon' };

const submit = vi.fn<(sent: typeof SENT) => Promise<OrderAnswer | null>>();

beforeEach(() => {
    vi.useFakeTimers();
    submit.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

async function ask(): Promise<OrderAnswer | null> {
    const asking = askForOrder(submit, SENT);
    await vi.runAllTimersAsync();
    return asking;
}

describe('askForOrder', () => {
    it('asks again with the same key and finds the first order', async () => {
        submit
            .mockRejectedValueOnce(new Error('Offline'))
            .mockResolvedValueOnce(PLACED);
        expect(await ask()).toEqual(PLACED);
        const keys = submit.mock.calls.map(([sent]) => sent.key);
        expect(keys).toEqual([SENT.key, SENT.key]);
    });

    it('gives nothing when no answer comes', async () => {
        submit.mockResolvedValue(NO_ANSWER);
        expect(await ask()).toBeNull();
        expect(submit).toHaveBeenCalledTimes(2);
    });

    it('takes a busy shop that answers as an answer', async () => {
        const answer = {
            kept: { cart: EXAMPLE_CART, keptUntil: 1 },
            problem: BUSY,
        };
        submit.mockResolvedValue(answer);
        expect(await ask()).toEqual(answer);
        expect(submit).toHaveBeenCalledOnce();
    });

    it('says to look at the bank only when paying online', () => {
        expect(noAnswerText(WayToPay.Online, CHECKOUT)).toContain(
            'afgeschreven',
        );
        expect(noAnswerText(WayToPay.Cash, CHECKOUT)).toContain('Bel ons');
    });
});

describe('shownRefusal', () => {
    it.each<[ShopProblem, string]>([
        [
            {
                code: ProblemCode.DetailsMissing,
                values: {
                    fields: [
                        { fault: DetailFault.Required, field: 'firstName' },
                    ],
                },
            },
            'firstName',
        ],
        [{ code: ProblemCode.InvalidPhone, values: {} }, 'phone'],
        [{ code: ProblemCode.InvalidEmail, values: {} }, 'email'],
        [
            { code: ProblemCode.PickupNotConfirmed, values: {} },
            'pickupConfirmed',
        ],
        [{ code: ProblemCode.TimeMissing, values: {} }, 'pickup'],
        [{ code: ProblemCode.NoTimeLeft, values: {} }, 'pickup'],
        [
            {
                code: ProblemCode.CouponEmail,
                values: { address: CouponAddress.Missing, code: 'PROEF' },
            },
            'email',
        ],
    ])('puts %o at its field', (problem, field) => {
        const { faults, messages } = shownRefusal(problem, DUTCH);
        expect(faults.map((fault) => fault.field)).toEqual([field]);
        expect(messages).toEqual([]);
    });

    it.each<[ShopProblem, RegExp]>([
        [
            { code: ProblemCode.OrderingOff, values: { reopensAt: null } },
            /Online bestellen staat/,
        ],
        [
            { code: ProblemCode.DishOff, values: { dish: DISH } },
            /Kapsalon is niet beschikbaar/,
        ],
        [BUSY, /Het is erg druk/],
        [{ code: ProblemCode.NotAllowed, values: {} }, /Er ging iets mis/],
    ])('shows %o as a message', (problem, text) => {
        const { faults, messages } = shownRefusal(problem, DUTCH);
        expect(faults).toEqual([]);
        expect(messages.join(' ')).toMatch(text);
    });

    it('reads the times again only when they changed', () => {
        expect(
            changesTimes({
                code: ProblemCode.DayClosed,
                values: { day: '2027-01-13' },
            }),
        ).toBe(true);
        expect(changesTimes(BUSY)).toBe(false);
    });
});

describe('the cart beside it', () => {
    it('names each problem once, but not a coupon that waits', () => {
        expect(
            cartFaults(
                {
                    ...EXAMPLE_CART,
                    problems: [
                        { code: ProblemCode.DishOff, values: { dish: DISH } },
                        { code: ProblemCode.DishOff, values: { dish: DISH } },
                        {
                            code: ProblemCode.CouponEmail,
                            values: {
                                address: CouponAddress.Missing,
                                code: 'X',
                            },
                        },
                    ],
                },
                DUTCH,
            ),
        ).toEqual(['Kapsalon is niet beschikbaar.']);
    });

    it('is another cart only when its dishes change', () => {
        expect(contentOf({ ...EXAMPLE_CART })).toBe(contentOf(EXAMPLE_CART));
    });
});
