import type { CartView } from '@minomarkt/shared/shapes/cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CartAnswer } from '~/features/cart/cart-answer';
import {
    type Cart,
    CartProvider,
    useCart,
} from '~/features/cart/cart-provider';
import { JOIN_MS } from '~/features/cart/change-queue';
import type * as CartActions from '~/features/cart/server/cart-actions';
import { writeCookie } from '~/features/consent/choice';
import type * as MenuOrderActions from '~/features/menu/order-actions';
import {
    type OrderActions,
    useOrderActions,
} from '~/features/menu/order-actions';

import { EXAMPLE_CART } from '../checkout/example-cart';
import { sampleLine, samplePackage } from './sample-cart';

const { actions, address, openPrivatePage } = vi.hoisted(() => ({
    actions: {
        askCart: vi.fn(),
        submitDishForm: vi.fn(),
        submitWish:
            vi.fn<
                (...sent: Parameters<typeof CartActions.submitWish>) => unknown
            >(),
    },
    address: { path: '/menu/' },
    openPrivatePage: vi.fn(),
}));

vi.mock('~/features/cart/server/cart-actions', () => actions);
vi.mock('next/navigation', () => ({
    unstable_isUnrecognizedActionError: () => false,
    usePathname: () => address.path,
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('~/features/cart/measure-cart', () => ({ measureCartEvent: vi.fn() }));
vi.mock('~/features/measuring', () => ({ openPrivatePage }));
vi.mock('~/features/menu', async () => {
    const own = await vi.importActual<typeof MenuOrderActions>(
        '~/features/menu/order-actions',
    );
    return { OrderActionsContext: own.OrderActionsContext };
});

const BUSY = { code: 'busy', values: {} } as const;

let cart: Cart;
let order: OrderActions;

function Page() {
    cart = useCart();
    order = useOrderActions();
    return null;
}

function cartWith(pieces: number, mark = String(pieces)): CartView {
    return {
        ...EXAMPLE_CART,
        count: pieces,
        lines: pieces === 0 ? [] : [sampleLine('line_1', { pieces })],
        mark,
    };
}

function kept(pieces: number): CartAnswer {
    return {
        kept: {
            cart: cartWith(pieces),
            keptUntil: Date.now() / 1000 + 172_800,
        },
        problem: null,
    };
}

function setCookie(value: string, seconds = 1000): void {
    writeCookie('mino_cart_size', value, seconds);
}

const pass = (milliseconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(milliseconds));

async function open(pieces: number): Promise<void> {
    if (pieces > 0) {
        setCookie(`${pieces}.${pieces}`);
        actions.askCart.mockResolvedValueOnce(kept(pieces));
    }
    render(
        <CartProvider>
            <Page />
        </CartProvider>,
    );
    await pass(0);
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
    setCookie('', -1);
});

describe('CartProvider', () => {
    it('asks nothing for a visitor without a cart', async () => {
        await open(0);
        expect(actions.askCart).not.toHaveBeenCalled();
        expect(cart.count).toBe(0);
        expect(cart.isWaiting).toBe(false);
    });

    it('knows the number from the cookie before the cart is read', async () => {
        setCookie('3.abc');
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        actions.askCart.mockReturnValue(promise);
        render(
            <CartProvider>
                <Page />
            </CartProvider>,
        );
        await pass(0);
        expect(cart.count).toBe(3);
        expect(cart.cart).toBeNull();
        await act(async () => {
            resolve(kept(3));
        });
        await pass(0);
        expect(order.amountOf('kapsalon')).toBe(3);
        expect(cart.isWaiting).toBe(false);
    });

    it('says whose page it stands on, until that page is left', async () => {
        await open(1);
        actions.submitWish.mockResolvedValue(kept(1));
        const leave = cart.store.standOnPageOf('cus_1');
        const spend = async () => {
            act(() => {
                void cart.store.change({ kind: 'set_points', points: 0 });
            });
            await pass(JOIN_MS);
            return actions.submitWish.mock.lastCall?.[0].owner;
        };
        expect(await spend()).toBe('cus_1');
        leave();
        expect(await spend()).toBeNull();
    });

    it('counts the dishes in packages for the limits', async () => {
        setCookie('4.4');
        actions.askCart.mockResolvedValueOnce({
            kept: {
                cart: {
                    ...cartWith(2, '4'),
                    count: 4,
                    packages: [samplePackage('box', ['line_2', 'line_3'])],
                },
                keptUntil: Date.now() / 1000 + 172_800,
            },
            problem: null,
        });
        render(
            <CartProvider>
                <Page />
            </CartProvider>,
        );
        await pass(0);
        expect(order.piecesPerDish()).toEqual(new Map([['kapsalon', 4]]));
        expect(order.amountOf('kapsalon')).toBe(2);
    });

    it('keeps the number when the shop does not answer', async () => {
        setCookie('3.abc');
        actions.askCart.mockResolvedValue({ kept: undefined, problem: BUSY });
        await open(0);
        act(() => {
            cart.store.startWith({ kept: undefined, problem: BUSY });
        });
        await pass(0);
        expect(cart.count).toBe(3);
        expect(cart.cart).toBeNull();
    });

    it('asks once when page and provider both want to read', async () => {
        setCookie('3.abc');
        actions.askCart.mockResolvedValue({ kept: undefined, problem: BUSY });
        await open(0);
        act(() => {
            cart.store.startWith({ kept: undefined, problem: BUSY });
            cart.store.readAgain();
        });
        await pass(0);
        expect(actions.askCart).toHaveBeenCalledTimes(2);
        expect(cart.isWaiting).toBe(false);
    });

    it('starts with the cart of the page without another question', async () => {
        await open(0);
        setCookie('2.2');
        const loaded = kept(2);
        act(() => {
            cart.store.startWith(loaded);
        });
        expect(cart.count).toBe(2);
        expect(cart.startedWith).toBe(loaded);
        expect(actions.askCart).not.toHaveBeenCalled();
    });

    it('asks once more on the last day, so the cart lives longer', async () => {
        await open(0);
        setCookie('2.2');
        actions.askCart.mockResolvedValue(kept(2));
        const onLastDay = {
            kept: { cart: cartWith(2), keptUntil: Date.now() / 1000 + 3600 },
            problem: null,
        };
        act(() => {
            cart.store.startWith(onLastDay);
        });
        expect(cart.count).toBe(2);
        await pass(0);
        expect(actions.askCart).toHaveBeenCalledOnce();
        act(() => {
            cart.store.take(onLastDay);
        });
        await pass(0);
        expect(actions.askCart).toHaveBeenCalledTimes(2);
    });

    it('shows a pressed amount at once and sends the last one', async () => {
        await open(1);
        actions.submitWish.mockResolvedValue(kept(3));
        act(() => {
            void order.setAmount('kapsalon', 2);
        });
        act(() => {
            void order.setAmount('kapsalon', 3);
        });
        expect(order.amountOf('kapsalon')).toBe(3);
        expect(order.isBusy('kapsalon')).toBe(true);
        await pass(JOIN_MS);

        expect(actions.submitWish).toHaveBeenCalledOnce();
        expect(actions.submitWish.mock.lastCall?.[0].wish).toEqual({
            change: { lineId: 'line_1', pieces: 3 },
            kind: 'change_line',
        });
        expect(cart.count).toBe(3);
        expect(order.isBusy('kapsalon')).toBe(false);
        expect(document.cookie).toContain('mino_cart_size=3.3');
    });

    it('counts a press in the header before the shop answers', async () => {
        await open(1);
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        actions.submitWish.mockReturnValue(promise);
        act(() => {
            void order.addDish({ choices: [], dishId: 'ayran', pieces: 2 });
        });
        expect(cart.count).toBe(3);
        expect(order.amountOf('ayran')).toBe(2);
        expect(cart.cart?.count).toBe(1);
        await act(async () => {
            resolve(kept(3));
        });
        await pass(0);
        expect(cart.count).toBe(3);
    });

    it('counts a dish once that is added and then changed', async () => {
        await open(1);
        actions.submitWish.mockReturnValue(new Promise(() => undefined));
        act(() => {
            void order.addDish({ choices: [], dishId: 'ayran', pieces: 2 });
        });
        act(() => {
            void order.setAmount('ayran', 3);
        });
        expect(order.amountOf('ayran')).toBe(3);
        expect(cart.count).toBe(4);
    });

    it('takes a line away at once and puts it back when refused', async () => {
        await open(2);
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        actions.submitWish.mockReturnValue(promise);
        act(() => {
            void cart.store.change({ kind: 'remove_line', lineId: 'line_1' });
        });
        expect(cart.count).toBe(0);
        expect(cart.shown?.lines).toEqual([]);
        expect(cart.cart?.lines).toHaveLength(1);
        await act(async () => {
            resolve({
                ...kept(2),
                problem: { code: 'not_allowed', values: {} },
            });
        });
        await pass(0);
        expect(cart.count).toBe(2);
        expect(cart.shown?.lines).toHaveLength(1);
    });

    it('never shows a half state when the answer comes', async () => {
        await open(1);
        actions.submitWish.mockResolvedValue(kept(3));
        const counts: number[] = [];
        cart.store.watch(() => {
            counts.push(cart.store.read().count);
        });
        act(() => {
            void order.addDish({ choices: [], dishId: 'kapsalon', pieces: 2 });
        });
        await pass(0);
        expect(new Set(counts)).toEqual(new Set([3]));
        expect(cart.waitsForTotal).toBe(false);
    });

    it('adds an absent dish and removes one that goes to zero', async () => {
        await open(0);
        actions.submitWish.mockResolvedValue(kept(1));
        act(() => {
            void order.setAmount('kapsalon', 1);
        });
        await pass(JOIN_MS);
        expect(actions.submitWish).toHaveBeenCalledOnce();

        actions.submitWish.mockResolvedValue(kept(0));
        act(() => {
            void order.setAmount('kapsalon', 0);
        });
        await pass(JOIN_MS);
        expect(actions.submitWish.mock.lastCall?.[0].wish).toEqual({
            kind: 'remove_line',
            lineId: 'line_1',
        });
        expect(cart.count).toBe(0);
    });

    it('adds to the dishes that it did not know yet', async () => {
        setCookie('3.3');
        actions.askCart.mockImplementation(
            () =>
                new Promise((resolve) => {
                    setTimeout(resolve, 500, kept(3));
                }),
        );
        actions.submitWish.mockResolvedValue(kept(4));
        render(
            <CartProvider>
                <Page />
            </CartProvider>,
        );
        act(() => {
            void order.setAmount('kapsalon', 1);
        });
        await pass(500);
        await pass(0);
        expect(actions.submitWish.mock.lastCall?.[0].wish).toMatchObject({
            change: { pieces: 4 },
        });
    });

    it('goes back to what the shop accepted, and tells why', async () => {
        await open(2);
        const problem = {
            code: 'too_many_of_dish',
            values: { dish: { id: 'kapsalon', name: 'Kapsalon' }, maximum: 2 },
        } as const;
        actions.submitWish.mockResolvedValue({ ...kept(2), problem });
        const listener = vi.fn();
        cart.store.listen(listener);
        const answer = vi.fn();
        act(() => {
            void order.setAmount('kapsalon', 3).then(answer);
        });
        await pass(JOIN_MS);

        expect(answer).toHaveBeenCalledWith(problem);
        expect(order.amountOf('kapsalon')).toBe(2);
        expect(listener).toHaveBeenCalledOnce();
        expect(listener.mock.lastCall?.[0]).toMatchObject({ problem });
        expect(await cart.store.settled()).toBe(false);
    });

    it('never throws, and reads the cart after no answer', async () => {
        await open(1);
        actions.submitWish.mockRejectedValue(new Error('No connection'));
        actions.askCart.mockResolvedValue(kept(2));
        const answer = vi.fn();
        act(() => {
            void order
                .addDish({ choices: [], dishId: 'kapsalon', pieces: 1 })
                .then(answer);
        });
        await pass(0);
        await pass(0);

        expect(answer).toHaveBeenCalledWith(BUSY);
        expect(actions.askCart).toHaveBeenCalledTimes(2);
        expect(cart.count).toBe(2);
    });

    it('asks again with the same key until the shop answers', async () => {
        await open(1);
        const wish = { choices: [], dishId: 'kapsalon', pieces: 1 };
        const add = async (dish = wish): Promise<string | undefined> => {
            act(() => {
                void order.addDish(dish);
            });
            await pass(0);
            await pass(0);
            return actions.submitWish.mock.lastCall?.[0].key;
        };
        actions.askCart.mockResolvedValue(kept(1));
        actions.submitWish.mockResolvedValueOnce({
            kept: undefined,
            problem: BUSY,
        });
        actions.submitWish.mockRejectedValueOnce(new Error('No answer'));
        actions.submitWish.mockResolvedValueOnce(kept(2));
        actions.submitWish.mockResolvedValueOnce(kept(3));

        const first = await add();
        expect(await add()).toBe(first);
        expect(await add()).toBe(first);
        expect(await add()).not.toBe(first);
    });

    it('makes a new key for a changed wish', async () => {
        await open(1);
        actions.askCart.mockResolvedValue(kept(1));
        actions.submitWish.mockResolvedValue({
            kept: undefined,
            problem: BUSY,
        });
        for (const pieces of [1, 2, 1]) {
            act(() => {
                void order.addDish({
                    choices: [],
                    dishId: 'kapsalon',
                    pieces,
                });
            });
            await pass(0);
            await pass(0);
        }
        const keys = actions.submitWish.mock.calls.map(([sent]) => sent.key);
        expect(new Set(keys).size).toBe(3);
    });

    it('tells the cart from before the first try', async () => {
        await open(1);
        actions.askCart.mockResolvedValue(kept(2));
        actions.submitWish.mockResolvedValueOnce({
            kept: undefined,
            problem: BUSY,
        });
        actions.submitWish.mockResolvedValueOnce(kept(2));
        const listener = vi.fn();
        cart.store.listen(listener);
        for (let press = 1; press <= 2; press += 1) {
            act(() => {
                void order.addDish({
                    choices: [],
                    dishId: 'kapsalon',
                    pieces: 1,
                });
            });
            await pass(0);
            await pass(0);
        }
        expect(listener.mock.lastCall?.[0]).toMatchObject({
            after: { count: 2 },
            before: { count: 1 },
            problem: null,
        });
    });

    it('does not double a first dish that arrived late', async () => {
        await open(0);
        actions.submitWish.mockResolvedValue({
            kept: undefined,
            problem: BUSY,
        });
        actions.askCart.mockImplementation(
            () =>
                new Promise((resolve) => {
                    setTimeout(resolve, 500, kept(1));
                }),
        );
        act(() => {
            void order.setAmount('kapsalon', 1);
        });
        await pass(JOIN_MS);
        act(() => {
            void order.setAmount('kapsalon', 1);
        });
        await pass(500);
        await pass(JOIN_MS);

        expect(actions.submitWish).toHaveBeenCalledOnce();
        expect(order.amountOf('kapsalon')).toBe(1);
    });

    it('follows another tab as soon as it is looked at', async () => {
        await open(1);
        setCookie('5.5');
        actions.askCart.mockResolvedValue(kept(5));
        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        await pass(0);
        expect(cart.count).toBe(5);

        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        await pass(0);
        expect(actions.askCart).toHaveBeenCalledTimes(2);
    });

    it('reads a cart that changed before the next page', async () => {
        const shop = (
            <CartProvider>
                <Page />
            </CartProvider>
        );
        const { rerender } = render(shop);
        await pass(0);
        expect(actions.askCart).not.toHaveBeenCalled();

        setCookie('4.4');
        actions.askCart.mockResolvedValue(kept(4));
        address.path = '/winkelmandje/';
        rerender(
            <CartProvider>
                <Page />
            </CartProvider>,
        );
        await pass(0);
        expect(cart.count).toBe(4);
        address.path = '/menu/';
    });

    it('is empty when the cart was ordered in another tab', async () => {
        await open(1);
        setCookie('', -1);
        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        expect(cart.cart).toBeNull();
        expect(cart.count).toBe(0);
        expect(actions.askCart).toHaveBeenCalledOnce();
    });

    it('goes to the order that was paid meanwhile', async () => {
        await open(1);
        const orderAddress = '/afrekenen/bestelling-ontvangen/1042/?code=test';
        actions.submitWish.mockResolvedValue({
            kept: null,
            problem: {
                code: 'cart_already_ordered',
                values: { address: orderAddress },
            },
        });
        act(() => {
            void order.addDish({
                choices: [],
                dishId: 'kapsalon',
                pieces: 1,
            });
        });
        await pass(0);
        expect(openPrivatePage).toHaveBeenCalledWith(orderAddress);
        expect(cart.orderAddress).toBe(orderAddress);
        expect(cart.count).toBe(0);
    });
});

describe('a change while an order is being paid', () => {
    const orderAddress = '/afrekenen/bestelling-ontvangen/1042/?code=test';
    const answer = vi.fn();

    async function choose(name: string): Promise<void> {
        fireEvent.click(screen.getByRole('button', { name }));
        await pass(0);
    }

    beforeEach(async () => {
        await open(1);
        actions.submitWish.mockResolvedValueOnce({
            ...kept(1),
            problem: {
                code: 'cart_already_ordered',
                values: { address: orderAddress },
            },
        });
        act(() => {
            void order
                .addDish({ choices: [], dishId: 'soep', pieces: 1 })
                .then(answer);
        });
        await pass(0);
        await act(() => vi.dynamicImportSettled());
    });

    it('asks first and does nothing by itself', () => {
        expect(screen.getByRole('alertdialog').textContent).toContain(
            'Wil je die annuleren en je winkelmandje aanpassen?',
        );
        expect(actions.submitWish).toHaveBeenCalledOnce();
        expect(openPrivatePage).not.toHaveBeenCalled();
        expect(cart.orderAddress).toBeNull();
        expect(answer).not.toHaveBeenCalled();
    });

    it('sends the same wish again after a yes', async () => {
        actions.submitWish.mockResolvedValueOnce(kept(2));
        await choose('Annuleren en aanpassen');
        const [first, second] = actions.submitWish.mock.calls.map(
            ([sent]) => sent,
        );
        expect(first).toMatchObject({ cancelsOrder: false });
        expect(second).toEqual({ ...first, cancelsOrder: true });
        expect(cart.count).toBe(2);
        expect(cart.askedOrder).toBeNull();
    });

    it('goes on paying without a change', async () => {
        await choose('Verder met betalen');
        expect(openPrivatePage).toHaveBeenCalledExactlyOnceWith(orderAddress);
        expect(actions.submitWish).toHaveBeenCalledOnce();
    });

    it('stays where it is when the question is closed', async () => {
        fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
        await pass(0);
        expect(cart.askedOrder).toBeNull();
        expect(answer.mock.lastCall?.[0]).toMatchObject({
            code: 'cart_already_ordered',
        });
        expect(openPrivatePage).not.toHaveBeenCalled();
        expect(await cart.store.settled()).toBe(false);
    });
});
