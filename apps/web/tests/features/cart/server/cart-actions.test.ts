import type { CartPackage, CartView } from '@minomarkt/shared/shapes/cart';
import { Locale } from '@minomarkt/shared/values/locale';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CartAnswer } from '~/features/cart/cart-answer';
import { refusalText } from '~/features/cart/cart-texts';
import type { CartWish } from '~/features/cart/cart-wishes';
import {
    submitDishForm,
    submitWish,
} from '~/features/cart/server/cart-actions';
import { readCartAgain } from '~/features/cart/server/cart-calls';
import { loadCart } from '~/features/cart/server/load-cart';
import { WishKind } from '~/features/cart/wish-kind';
import { DirectOrderField } from '~/features/menu/direct-order-field';
import { forOwner } from '~/server/owner-of-page';

import { sampleLine, samplePackage } from '../sample-cart';

const { cookie, passMessages, readSession, redirect, shop } = vi.hoisted(
    () => ({
        cookie: {
            endOf: vi.fn(),
            endsSoon: vi.fn(),
            forgetCart: vi.fn(),
            forgetVisit: vi.fn(),
            keepCart: vi.fn(),
            readCartOfVisitor: vi.fn(),
            readVisit: vi.fn(),
        },
        passMessages: vi.fn(),
        readSession: vi.fn(),
        redirect: vi.fn(),
        shop: {
            addCoupon: vi.fn(),
            addDish: vi.fn(),
            changeLine: vi.fn(),
            changePackage: vi.fn(),
            keepCartLonger: vi.fn(),
            makeCart: vi.fn(),
            readCart: vi.fn(),
            readCheckoutCart: vi.fn(),
            readCustomer: vi.fn(),
            rememberWelcome: vi.fn(),
            removeCoupon: vi.fn(),
            removeLine: vi.fn(),
            removePackage: vi.fn(),
            reopenCart: vi.fn(),
            restoreLine: vi.fn(),
            setPoints: vi.fn(),
        },
    }),
);

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('~/components/messages/pass-messages', () => ({
    PassedFor: { NextPage: 5 },
    passMessages,
}));
vi.mock('~/features/cart/server/cart-cookie', () => cookie);
vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => shop);

const KEY = 'press-0001';
const VISITOR = { id: 'cart_1', keptUntil: 100 };
const DAY_LATER = 86_500;
const ADDRESS = '/afrekenen/bestelling-ontvangen/1042/?code=secret';
const VISIT = 'visit-0001';
const ORDER = { choices: [], dishId: 'kapsalon', pieces: 1 };
const DISH = { ...ORDER, key: KEY };
const ADD_DISH: CartWish = { kind: WishKind.AddDish, order: ORDER };
const ORDERED = {
    code: 'cart_already_ordered',
    values: { address: ADDRESS },
};
const BUSY = { code: 'busy', values: {} } as const;
const NOT_FOUND = { code: 'not_found', values: {} };

function send(wish: CartWish, cancelsOrder = false): Promise<CartAnswer> {
    return submitWish({ cancelsOrder, key: KEY, owner: null, wish });
}

function cartWith(changes: Partial<CartView>): CartView {
    return { ...EXAMPLE_CART, ...changes };
}

const CHANGED = cartWith({ mark: 'changed' });
const UNPAID = cartWith({
    lines: [sampleLine('old_1')],
    openOrder: { address: ADDRESS, heldUntil: null },
    packages: [samplePackage('old_key', ['old_2'])],
});
const REOPENED = {
    cart: cartWith({ packages: [samplePackage('new_key', ['new_2'])] }),
    cartId: 'cart_2',
    lines: [
        { newLineId: 'new_1', oldLineId: 'old_1' },
        { newLineId: 'new_2', oldLineId: 'old_2' },
    ],
};

beforeEach(() => {
    cookie.readCartOfVisitor.mockResolvedValue(VISITOR);
    cookie.endOf.mockReturnValue(100);
    cookie.keepCart.mockResolvedValue(200);
    cookie.readVisit.mockResolvedValue(null);
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('a change of the cart', () => {
    it.each<[CartWish, keyof typeof shop, unknown[]]>([
        [
            { code: ' ZOMER10 ', kind: WishKind.AddCoupon },
            'addCoupon',
            [{ code: 'ZOMER10', key: KEY }],
        ],
        [
            { code: 'ZOMER10', kind: WishKind.RemoveCoupon },
            'removeCoupon',
            [{ code: 'ZOMER10', key: KEY }],
        ],
        [
            {
                change: { packageKey: 'box', pieces: 2 },
                kind: WishKind.ChangePackage,
            },
            'changePackage',
            ['box', { key: KEY, pieces: 2 }],
        ],
        [
            { kind: WishKind.RemoveLine, lineId: 'line_1' },
            'removeLine',
            ['line_1', { key: KEY }],
        ],
        [
            { kind: WishKind.Restore, removedKey: 'gone_1' },
            'restoreLine',
            ['gone_1', { key: KEY }],
        ],
        [
            { kind: WishKind.SetPoints, points: 200 },
            'setPoints',
            [{ key: KEY, points: 200 }],
        ],
    ])('sends %o to its own address', async (wish, call, sent) => {
        shop[call].mockResolvedValue(CHANGED);
        expect((await send(wish)).kept?.cart).toBe(CHANGED);
        expect(shop[call]).toHaveBeenCalledExactlyOnceWith('cart_1', ...sent);
    });

    it('asks Medusa once and sets no cookie', async () => {
        shop.addDish.mockResolvedValue(CHANGED);
        expect(await send(ADD_DISH)).toEqual({
            kept: { cart: CHANGED, keptUntil: 100 },
            problem: null,
        });
        expect(shop.addDish).toHaveBeenCalledExactlyOnceWith('cart_1', DISH);
        expect(shop.makeCart).not.toHaveBeenCalled();
        expect(cookie.keepCart).not.toHaveBeenCalled();
    });

    it('makes a cart at the first dish', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        shop.makeCart.mockResolvedValue({
            cart: EXAMPLE_CART,
            cartId: 'cart_9',
        });
        shop.addDish.mockResolvedValue(CHANGED);

        const answer = await send(ADD_DISH);

        expect(cookie.keepCart).toHaveBeenCalledWith('cart_9', EXAMPLE_CART);
        expect(shop.addDish).toHaveBeenCalledWith('cart_9', DISH);
        expect(answer.kept?.cart).toBe(CHANGED);
        expect(JSON.stringify(answer)).not.toContain('cart_9');
    });

    it('makes no cart for a line that is not there', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        const answer = await send({
            change: { lineId: 'line_1', pieces: 2 },
            kind: WishKind.ChangeLine,
        });
        expect(answer).toEqual({
            kept: null,
            problem: { code: 'cart_empty', values: {} },
        });
        expect(shop.makeCart).not.toHaveBeenCalled();
    });

    it('starts again when the cart is unknown', async () => {
        shop.addDish.mockResolvedValueOnce(NOT_FOUND);
        shop.addDish.mockResolvedValueOnce(CHANGED);
        shop.makeCart.mockResolvedValue({
            cart: EXAMPLE_CART,
            cartId: 'cart_9',
        });
        expect((await send(ADD_DISH)).problem).toBeNull();
        expect(shop.addDish).toHaveBeenLastCalledWith('cart_9', DISH);
    });

    it('gives a refusal together with the present cart', async () => {
        const problem = { code: 'too_heavy', values: { maximumKg: 50 } };
        shop.addDish.mockResolvedValue({ ...problem, cart: CHANGED });
        expect(await send(ADD_DISH)).toEqual({
            kept: { cart: CHANGED, keptUntil: 100 },
            problem,
        });
    });

    it('does not guess the cart when nothing answered', async () => {
        const problem = { code: 'busy', values: {} };
        shop.addDish.mockResolvedValue(problem);
        expect(await send(ADD_DISH)).toEqual({ kept: undefined, problem });
    });

    it('sends nothing that is wrong', async () => {
        const answer = await send({
            kind: WishKind.AddDish,
            order: { ...ORDER, pieces: 0 },
        });
        expect(answer.problem?.code).toBe('not_found');
        expect(shop.addDish).not.toHaveBeenCalled();
    });
});

it('writes the cookie again when the cart lives an hour longer', async () => {
    shop.addDish.mockResolvedValue(CHANGED);
    cookie.endOf.mockReturnValue(3700);
    cookie.keepCart.mockResolvedValue(3700);
    expect((await send(ADD_DISH)).kept?.keptUntil).toBe(3700);
    expect(cookie.keepCart).toHaveBeenCalledExactlyOnceWith('cart_1', CHANGED);
});

it('leaves the cookie alone for less than an hour', async () => {
    shop.addDish.mockResolvedValue(CHANGED);
    cookie.endOf.mockReturnValue(3699);
    expect((await send(ADD_DISH)).kept?.keptUntil).toBe(100);
    expect(cookie.keepCart).not.toHaveBeenCalled();
});

describe('a dish that is ordered without scripts', () => {
    function form(pieces: string): FormData {
        const sent = new FormData();
        sent.set(DirectOrderField.DishId, 'kapsalon');
        sent.set(DirectOrderField.Pieces, pieces);
        return sent;
    }

    it('goes to the cart and says what was added', async () => {
        shop.addDish.mockResolvedValue(
            cartWith({ lines: [sampleLine('line_1')] }),
        );
        await submitDishForm(form('2'));
        expect(passMessages).toHaveBeenCalledExactlyOnceWith(
            [
                {
                    kind: 'success',
                    text: '2× Kapsalon toegevoegd aan winkelmandje',
                },
            ],
            5,
        );
        expect(redirect).toHaveBeenCalledExactlyOnceWith('/winkelmandje/');
    });

    it.each([
        [
            {
                code: 'too_many_of_dish',
                values: {
                    dish: { id: 'kapsalon', name: 'Kapsalon' },
                    maximum: 20,
                },
            },
        ],
        [BUSY],
    ] as const)('says why nothing was added: %o', async (problem) => {
        shop.addDish.mockResolvedValue(problem);
        await submitDishForm(form('1'));
        expect(passMessages).toHaveBeenCalledExactlyOnceWith(
            [
                {
                    kind: 'error',
                    text: refusalText(problem, shopWordsIn(Locale.Dutch)),
                },
            ],
            5,
        );
    });

    it('says that a wrong amount is refused', async () => {
        await submitDishForm(form('veel'));
        expect(shop.addDish).not.toHaveBeenCalled();
        expect(passMessages).toHaveBeenCalledExactlyOnceWith(
            [expect.objectContaining({ kind: 'error' })],
            5,
        );
    });
});

describe('a cart that was ordered', () => {
    it('is opened again before a line changes', async () => {
        shop.changeLine.mockResolvedValueOnce({ ...ORDERED, cart: UNPAID });
        shop.changeLine.mockResolvedValueOnce(CHANGED);
        shop.reopenCart.mockResolvedValue(REOPENED);

        const answer = await send({
            change: { lineId: 'old_1', pieces: 3 },
            kind: WishKind.ChangeLine,
        });

        expect(shop.reopenCart).toHaveBeenCalledWith(
            { key: 'secret', number: '1042' },
            {
                cancelsOrder: false,
                cartId: null,
                key: `${KEY}-reopen`,
            },
        );
        expect(shop.changeLine).toHaveBeenLastCalledWith('cart_2', 'new_1', {
            key: KEY,
            pieces: 3,
        });
        expect(answer.kept).toEqual({ cart: CHANGED, keptUntil: 200 });
    });

    it('finds a package back by its dishes', async () => {
        shop.removePackage.mockResolvedValueOnce({
            ...ORDERED,
            cart: UNPAID,
        });
        shop.removePackage.mockResolvedValueOnce(CHANGED);
        shop.reopenCart.mockResolvedValue(REOPENED);

        await send({ kind: WishKind.RemovePackage, packageKey: 'old_key' });

        const [newKey] = REOPENED.cart.packages.map(
            ({ key }: CartPackage) => key,
        );
        expect(shop.removePackage).toHaveBeenLastCalledWith('cart_2', newKey, {
            key: KEY,
        });
    });

    it('is not opened while it is being paid', async () => {
        shop.addDish.mockResolvedValue({ ...ORDERED, cart: UNPAID });
        shop.reopenCart.mockResolvedValue(ORDERED);
        expect(await send(ADD_DISH)).toEqual({
            kept: { cart: UNPAID, keptUntil: 100 },
            problem: ORDERED,
        });
        expect(shop.addDish).toHaveBeenCalledOnce();
        expect(cookie.keepCart).not.toHaveBeenCalled();
        expect(cookie.forgetCart).not.toHaveBeenCalled();
    });

    it('is opened with the consent of the customer', async () => {
        shop.addDish.mockResolvedValueOnce({ ...ORDERED, cart: UNPAID });
        shop.addDish.mockResolvedValueOnce(CHANGED);
        shop.reopenCart.mockResolvedValue(REOPENED);
        const answer = await send(ADD_DISH, true);
        expect(shop.reopenCart.mock.lastCall?.[1]).toMatchObject({
            cancelsOrder: true,
        });
        expect(shop.addDish).toHaveBeenLastCalledWith('cart_2', DISH);
        expect(answer.kept).toEqual({ cart: CHANGED, keptUntil: 200 });
    });

    it('goes to the order when it was paid meanwhile', async () => {
        shop.addDish.mockResolvedValue({ ...ORDERED, cart: UNPAID });
        shop.reopenCart.mockResolvedValue({ number: '1042' });

        expect(await send(ADD_DISH)).toEqual({
            kept: null,
            problem: ORDERED,
        });
        expect(shop.addDish).toHaveBeenCalledOnce();
        expect(cookie.forgetCart).toHaveBeenCalledOnce();
    });

    it('keeps the cart when it may not be opened', async () => {
        const problem = {
            code: 'not_possible_now',
            values: { at: null, person: null, state: null },
        };
        shop.addDish.mockResolvedValue({ ...ORDERED, cart: UNPAID });
        shop.reopenCart.mockResolvedValue(problem);
        expect(await send(ADD_DISH)).toEqual({
            kept: { cart: UNPAID, keptUntil: 100 },
            problem,
        });
    });

    it('asks again with the same key when nothing answered', async () => {
        shop.addDish.mockResolvedValueOnce({ ...ORDERED, cart: UNPAID });
        shop.addDish.mockResolvedValueOnce(CHANGED);
        shop.reopenCart.mockResolvedValueOnce(BUSY);
        shop.reopenCart.mockResolvedValueOnce(REOPENED);
        expect((await send(ADD_DISH)).problem).toBeNull();
        const [first, second] = shop.reopenCart.mock.calls;
        expect(second).toEqual(first);
    });

    it('does not guess the cart when it stays silent', async () => {
        shop.addDish.mockResolvedValue({ ...ORDERED, cart: UNPAID });
        shop.reopenCart.mockResolvedValue(BUSY);
        expect(await send(ADD_DISH)).toEqual({
            kept: undefined,
            problem: BUSY,
        });
    });

    it('is left alone by the welcome page', async () => {
        cookie.readVisit.mockResolvedValue(VISIT);
        shop.rememberWelcome.mockResolvedValue({ ...ORDERED, cart: UNPAID });
        shop.readCart.mockResolvedValue(ORDERED);
        expect(await send({ kind: WishKind.RememberWelcome })).toEqual({
            kept: undefined,
            problem: null,
        });
        expect(shop.reopenCart).not.toHaveBeenCalled();
        expect(cookie.forgetCart).not.toHaveBeenCalled();
        expect(cookie.forgetVisit).not.toHaveBeenCalled();
    });

    it('is opened again for the checkout', async () => {
        shop.readCart.mockResolvedValue(UNPAID);
        shop.reopenCart.mockResolvedValue(REOPENED);
        expect((await send({ kind: WishKind.OpenOrder })).kept).toEqual({
            cart: REOPENED.cart,
            keptUntil: 200,
        });
    });
});

describe('a visit to the welcome page', () => {
    beforeEach(() => {
        cookie.readVisit.mockResolvedValueOnce(VISIT);
        cookie.readVisit.mockResolvedValue(null);
        shop.rememberWelcome.mockResolvedValue(CHANGED);
    });

    it('is on a new cart before its first dish', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        shop.makeCart.mockResolvedValue({
            cart: EXAMPLE_CART,
            cartId: 'cart_9',
        });
        shop.addDish.mockResolvedValue(CHANGED);
        await send(ADD_DISH);
        expect(shop.rememberWelcome).toHaveBeenCalledExactlyOnceWith('cart_9', {
            key: VISIT,
        });
        expect(shop.rememberWelcome).toHaveBeenCalledBefore(shop.addDish);
        expect(cookie.forgetVisit).toHaveBeenCalledOnce();
    });

    it('counts once when the script tells it as well', async () => {
        shop.readCart.mockResolvedValue(CHANGED);
        const answer = await send({ kind: WishKind.RememberWelcome });
        expect(answer.kept?.cart).toBe(CHANGED);
        expect(shop.rememberWelcome).toHaveBeenCalledExactlyOnceWith('cart_1', {
            key: VISIT,
        });
    });

    it('makes no cart by itself', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        await send({ kind: WishKind.RememberWelcome });
        expect(shop.makeCart).not.toHaveBeenCalled();
        expect(cookie.forgetVisit).not.toHaveBeenCalled();
    });

    it.each([
        ['waits when nothing answered', BUSY, 0],
        ['waits when the cart is unknown', NOT_FOUND, 0],
        ['ends when the offer is over', { ...NOT_FOUND, cart: CHANGED }, 1],
    ])('%s', async (_, refusal, times) => {
        shop.rememberWelcome.mockResolvedValue(refusal);
        shop.readCart.mockResolvedValue(CHANGED);
        expect((await readCartAgain()).kept?.cart).toBe(CHANGED);
        expect(cookie.forgetVisit).toHaveBeenCalledTimes(times);
    });

    it('shows in a cart that the page itself reads', async () => {
        expect((await loadCart()).kept?.cart).toBe(CHANGED);
        expect(shop.readCart).not.toHaveBeenCalled();
        expect(cookie.forgetVisit).not.toHaveBeenCalled();
    });
});

describe('reading the cart', () => {
    it('lets Medusa keep the cart longer on its last day', async () => {
        cookie.endsSoon.mockReturnValue(true);
        shop.readCart.mockResolvedValue(EXAMPLE_CART);
        shop.keepCartLonger.mockResolvedValue(CHANGED);
        cookie.endOf.mockReturnValue(DAY_LATER);
        cookie.keepCart.mockResolvedValue(DAY_LATER);
        expect(await readCartAgain()).toEqual({
            kept: { cart: CHANGED, keptUntil: DAY_LATER },
            problem: null,
        });
        expect(cookie.keepCart).toHaveBeenCalledExactlyOnceWith(
            'cart_1',
            CHANGED,
        );
    });

    it('promises nothing longer when Medusa does not answer', async () => {
        cookie.endsSoon.mockReturnValue(true);
        shop.readCart.mockResolvedValue(CHANGED);
        shop.keepCartLonger.mockResolvedValue(BUSY);
        expect((await readCartAgain()).kept?.keptUntil).toBe(100);
        expect(cookie.keepCart).not.toHaveBeenCalled();
    });

    it.each([
        ['is unknown', NOT_FOUND, null],
        ['was received', ORDERED, ORDERED],
    ])('takes the cookies away when it %s', async (_, refusal, problem) => {
        shop.readCart.mockResolvedValue(refusal);
        expect(await readCartAgain()).toEqual({ kept: null, problem });
        expect(cookie.forgetCart).toHaveBeenCalledOnce();
    });
});

describe('a page of another customer', () => {
    const POINTS: CartWish = { kind: WishKind.SetPoints, points: 50 };

    function sendFrom(owner: string): Promise<CartAnswer> {
        return submitWish({
            cancelsOrder: false,
            key: KEY,
            owner,
            wish: POINTS,
        });
    }

    beforeEach(() => {
        readSession.mockResolvedValue('invented-token');
        shop.readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
        shop.setPoints.mockImplementation(answerAsShop('cus_1', CHANGED));
        shop.readCart.mockImplementation(answerAsShop('cus_1', CHANGED));
    });

    const REFUSED = {
        kept: undefined,
        problem: { code: 'changed_meanwhile' },
    };

    it('is refused by the shop, which gives nothing of the cart', async () => {
        expect(await sendFrom('cus_2')).toMatchObject(REFUSED);
        expect(await forOwner('cus_2', readCartAgain)).toMatchObject(REFUSED);
        expect(shop.readCustomer).not.toHaveBeenCalled();
        expect(cookie.forgetCart).not.toHaveBeenCalled();
    });

    it('is refused without a cart too', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        expect(await sendFrom('cus_2')).toMatchObject(REFUSED);
        expect(await forOwner('cus_2', readCartAgain)).toMatchObject(REFUSED);
        expect(shop.setPoints).not.toHaveBeenCalled();
        expect(shop.makeCart).not.toHaveBeenCalled();
    });

    it('works for its own customer', async () => {
        expect((await sendFrom('cus_1')).problem).toBeNull();
        expect(shop.setPoints).toHaveBeenCalledOnce();
        expect(shop.readCustomer).not.toHaveBeenCalled();
    });

    it('goes on for a guest after signing out', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        readSession.mockResolvedValue(null);
        expect((await sendFrom('cus_2')).problem).not.toMatchObject({
            code: 'changed_meanwhile',
        });
    });
});
