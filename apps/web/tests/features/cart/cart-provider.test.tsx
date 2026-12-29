import type { CartView } from '@minomarkt/shared/shapes/cart';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CartAnswer } from '~/features/cart/cart-answer';
import {
    type Cart,
    CartProvider,
    useCart,
} from '~/features/cart/cart-provider';
import type { ReadCart } from '~/features/cart/cart-shape';
import { JOIN_MS } from '~/features/cart/change-queue';
import type * as CartActions from '~/features/cart/server/cart-actions';
import { writeCookie } from '~/features/consent/choice';
import type * as MenuOrderActions from '~/features/menu/order-actions';
import {
    type OrderActions,
    useOrderActions,
} from '~/features/menu/order-actions';
import { queryKeys } from '~/lib/query/query-keys';

import { EXAMPLE_CART } from '../checkout/example-cart';
import {
    sampleLine,
    samplePackage,
    sampleSeenDish,
    sampleSeenPackage,
} from './sample-cart';

const { actions, address, askCartNow, openPrivatePage } = vi.hoisted(() => ({
    actions: {
        submitDishForm: vi.fn(),
        submitWish:
            vi.fn<
                (...sent: Parameters<typeof CartActions.submitWish>) => unknown
            >(),
    },
    address: { path: '/menu/' },
    askCartNow: vi.fn(),
    openPrivatePage: vi.fn(),
}));

vi.mock('~/features/cart/server/cart-actions', () => actions);
vi.mock('~/features/cart/ask-cart', () => ({ askCartNow }));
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
let queries: QueryClient;

function Page() {
    cart = useCart();
    order = useOrderActions();
    queries = useQueryClient();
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

async function open(pieces: number, isUsed = true): Promise<void> {
    if (pieces > 0) {
        setCookie(`${pieces}.${pieces}`);
        askCartNow.mockResolvedValueOnce(kept(pieces));
    }
    render(
        <WithQuery>
            <CartProvider depositMode="off">
                <Page />
            </CartProvider>
        </WithQuery>,
    );
    if (isUsed) {
        fireEvent.keyDown(document.body);
        await act(() => vi.dynamicImportSettled());
    }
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
        expect(askCartNow).not.toHaveBeenCalled();
        expect(cart.count).toBe(0);
        expect(cart.isWaiting).toBe(false);
    });

    it('knows the number from the cookie before the cart is read', async () => {
        setCookie('3.abc');
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        askCartNow.mockReturnValue(promise);
        render(
            <WithQuery>
                <CartProvider depositMode="off">
                    <Page />
                </CartProvider>
            </WithQuery>,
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
        const leave = cart.cartClient.standOnPageOf('cus_1');
        const spend = async () => {
            act(() => {
                void cart.cartClient.change({ kind: 'set_points', points: 0 });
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
        askCartNow.mockResolvedValueOnce({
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
            <WithQuery>
                <CartProvider depositMode="off">
                    <Page />
                </CartProvider>
            </WithQuery>,
        );
        await pass(0);
        expect(order.piecesPerDish()).toEqual(new Map([['kapsalon', 4]]));
        expect(order.amountOf('kapsalon')).toBe(2);
    });

    it('keeps the number when the shop does not answer', async () => {
        setCookie('3.abc');
        askCartNow.mockRejectedValue(new Error('No answer'));
        await open(0);
        act(() => {
            cart.cartClient.open({ kept: undefined, problem: BUSY });
        });
        await pass(0);
        expect(cart.count).toBe(3);
        expect(cart.cart).toBeNull();
    });

    it('asks once when page and provider both want to read', async () => {
        setCookie('3.abc');
        askCartNow.mockRejectedValue(new Error('No answer'));
        await open(0);
        act(() => {
            cart.cartClient.open({ kept: undefined, problem: BUSY });
            cart.cartClient.readAgain();
        });
        await pass(0);
        expect(askCartNow).toHaveBeenCalledTimes(2);
        expect(cart.isWaiting).toBe(false);
    });

    it('believes one answer for everybody who asked for it', async () => {
        setCookie('3.3');
        askCartNow.mockResolvedValue(kept(3));
        await open(0);
        act(() => {
            cart.cartClient.readAgain();
            cart.cartClient.readAgain();
        });
        await pass(0);
        expect(askCartNow).toHaveBeenCalledTimes(2);
        expect(cart.hasFailed).toBe(false);
        expect(cart.count).toBe(3);
    });

    it('starts with the cart of the page without another question', async () => {
        await open(0);
        setCookie('2.2');
        act(() => {
            cart.cartClient.take(kept(2));
            cart.cartClient.open(kept(2));
        });
        await pass(0);
        expect(cart.count).toBe(2);
        expect(askCartNow).not.toHaveBeenCalled();
    });

    it('asks when the page is older than the cookie', async () => {
        await open(0);
        setCookie('3.3');
        askCartNow.mockResolvedValue(kept(3));
        act(() => {
            cart.cartClient.open(kept(2));
        });
        await pass(0);
        expect(cart.count).toBe(3);
        expect(askCartNow).toHaveBeenCalledOnce();
    });

    it('asks once more on the last day, so the cart lives longer', async () => {
        await open(0);
        setCookie('2.2');
        askCartNow.mockResolvedValue(kept(2));
        const onLastDay = {
            kept: { cart: cartWith(2), keptUntil: Date.now() / 1000 + 3600 },
            problem: null,
        };
        act(() => {
            queries.setQueryData(queryKeys.cart('nl'), onLastDay);
            cart.cartClient.open(onLastDay);
        });
        expect(cart.count).toBe(2);
        await pass(0);
        expect(askCartNow).toHaveBeenCalledOnce();
        act(() => {
            cart.cartClient.take(onLastDay);
        });
        await pass(0);
        expect(askCartNow).toHaveBeenCalledTimes(2);
    });

    it('shows a pressed amount at once and sends the last one', async () => {
        await open(1);
        actions.submitWish.mockResolvedValue(kept(3));
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 2);
        });
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 3);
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
            void order.addDish(
                { choices: [], dishId: 'ayran', pieces: 2 },
                sampleSeenDish('ayran'),
            );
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
            void order.addDish(
                { choices: [], dishId: 'ayran', pieces: 2 },
                sampleSeenDish('ayran'),
            );
        });
        act(() => {
            void order.setAmount(sampleSeenDish('ayran'), 3);
        });
        expect(order.amountOf('ayran')).toBe(3);
        expect(cart.count).toBe(4);
    });

    it('takes a line away at once and puts it back when refused', async () => {
        await open(2);
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        actions.submitWish.mockReturnValue(promise);
        act(() => {
            void cart.cartClient.change({
                kind: 'remove_line',
                lineId: 'line_1',
            });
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
        cart.cartClient.watch(() => {
            counts.push(cart.cartClient.read().count);
        });
        act(() => {
            void order.addDish(
                { choices: [], dishId: 'kapsalon', pieces: 2 },
                sampleSeenDish('kapsalon'),
            );
        });
        await pass(0);
        expect(
            counts.filter((count, place) => count !== counts[place - 1]),
        ).toEqual([1, 3]);
        expect(cart.waitsForTotal).toBe(false);
    });

    it('adds an absent dish and removes one that goes to zero', async () => {
        await open(0);
        actions.submitWish.mockResolvedValue(kept(1));
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 1);
        });
        await pass(JOIN_MS);
        expect(actions.submitWish).toHaveBeenCalledOnce();

        actions.submitWish.mockResolvedValue(kept(0));
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 0);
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
        askCartNow.mockImplementation(
            () =>
                new Promise((resolve) => {
                    setTimeout(resolve, 500, kept(3));
                }),
        );
        actions.submitWish.mockResolvedValue(kept(4));
        render(
            <WithQuery>
                <CartProvider depositMode="off">
                    <Page />
                </CartProvider>
            </WithQuery>,
        );
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 1);
        });
        await pass(500);
        await pass(0);
        expect(actions.submitWish.mock.lastCall?.[0].wish).toMatchObject({
            change: { pieces: 4 },
        });
        expect(askCartNow).toHaveBeenCalledOnce();
    });

    it('goes back to what the shop accepted, and tells why', async () => {
        await open(2);
        const problem = {
            code: 'too_many_of_dish',
            values: { dish: { id: 'kapsalon', name: 'Kapsalon' }, maximum: 2 },
        } as const;
        actions.submitWish.mockResolvedValue({ ...kept(2), problem });
        const listener = vi.fn();
        cart.cartClient.listen(listener);
        const answer = vi.fn();
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 3).then(answer);
        });
        await pass(JOIN_MS);

        expect(answer).toHaveBeenCalledWith(problem);
        expect(order.amountOf('kapsalon')).toBe(2);
        expect(listener).toHaveBeenCalledOnce();
        expect(listener.mock.lastCall?.[0]).toMatchObject({ problem });
        expect(await cart.cartClient.settled()).toBe(false);
    });

    it('never throws, and reads the cart after no answer', async () => {
        await open(1);
        actions.submitWish.mockRejectedValue(new Error('No connection'));
        askCartNow.mockResolvedValue(kept(2));
        const answer = vi.fn();
        act(() => {
            void order
                .addDish(
                    { choices: [], dishId: 'kapsalon', pieces: 1 },
                    sampleSeenDish('kapsalon'),
                )
                .then(answer);
        });
        await pass(0);
        await pass(0);

        expect(answer).toHaveBeenCalledWith(BUSY);
        expect(askCartNow).toHaveBeenCalledTimes(2);
        expect(cart.count).toBe(2);
    });

    it('asks again with the same key until the shop answers', async () => {
        await open(1);
        const wish = { choices: [], dishId: 'kapsalon', pieces: 1 };
        const add = async (dish = wish): Promise<string | undefined> => {
            act(() => {
                void order.addDish(dish, sampleSeenDish('kapsalon'));
            });
            await pass(0);
            await pass(0);
            return actions.submitWish.mock.lastCall?.[0].key;
        };
        askCartNow.mockResolvedValue(kept(1));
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
        askCartNow.mockResolvedValue(kept(1));
        actions.submitWish.mockResolvedValue({
            kept: undefined,
            problem: BUSY,
        });
        for (const pieces of [1, 2, 1]) {
            act(() => {
                void order.addDish(
                    {
                        choices: [],
                        dishId: 'kapsalon',
                        pieces,
                    },
                    sampleSeenDish('kapsalon'),
                );
            });
            await pass(0);
            await pass(0);
        }
        const keys = actions.submitWish.mock.calls.map(([sent]) => sent.key);
        expect(new Set(keys).size).toBe(3);
    });

    it('tells the cart from before the first try', async () => {
        await open(1);
        askCartNow.mockResolvedValue(kept(2));
        actions.submitWish.mockResolvedValueOnce({
            kept: undefined,
            problem: BUSY,
        });
        actions.submitWish.mockResolvedValueOnce(kept(2));
        const listener = vi.fn();
        cart.cartClient.listen(listener);
        for (let press = 1; press <= 2; press += 1) {
            act(() => {
                void order.addDish(
                    {
                        choices: [],
                        dishId: 'kapsalon',
                        pieces: 1,
                    },
                    sampleSeenDish('kapsalon'),
                );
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
        askCartNow.mockImplementation(
            () =>
                new Promise((resolve) => {
                    setTimeout(resolve, 500, kept(1));
                }),
        );
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 1);
        });
        await pass(JOIN_MS);
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 1);
        });
        await pass(500);
        await pass(JOIN_MS);

        expect(actions.submitWish).toHaveBeenCalledOnce();
        expect(order.amountOf('kapsalon')).toBe(1);
    });

    it('follows another tab as soon as it is looked at', async () => {
        await open(1);
        setCookie('5.5');
        askCartNow.mockResolvedValue(kept(5));
        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        await pass(0);
        expect(cart.count).toBe(5);

        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        await pass(0);
        expect(askCartNow).toHaveBeenCalledTimes(2);
    });

    it('reads a cart that changed before the next page', async () => {
        const shop = (
            <WithQuery>
                <CartProvider depositMode="off">
                    <Page />
                </CartProvider>
            </WithQuery>
        );
        const { rerender } = render(shop);
        await pass(0);
        expect(askCartNow).not.toHaveBeenCalled();

        setCookie('4.4');
        askCartNow.mockResolvedValue(kept(4));
        address.path = '/winkelmandje/';
        rerender(
            <WithQuery>
                <CartProvider depositMode="off">
                    <Page />
                </CartProvider>
            </WithQuery>,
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
        expect(askCartNow).toHaveBeenCalledOnce();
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
            void order.addDish(
                {
                    choices: [],
                    dishId: 'kapsalon',
                    pieces: 1,
                },
                sampleSeenDish('kapsalon'),
            );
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
                .addDish(
                    { choices: [], dishId: 'soep', pieces: 1 },
                    sampleSeenDish('soep'),
                )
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
        expect(await cart.cartClient.settled()).toBe(false);
    });
});

describe('a new dish', () => {
    const answers = () => {
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        actions.submitWish.mockReturnValueOnce(promise);
        return async (answer: CartAnswer) => {
            await act(async () => {
                resolve(answer);
            });
            await pass(0);
        };
    };

    const withLine = (
        id: string,
        pieces: number,
        mark = `${id}-${pieces}`,
    ): CartAnswer => ({
        kept: {
            cart: {
                ...EXAMPLE_CART,
                count: pieces,
                lines: [sampleLine(id, { dishId: 'ayran', pieces })],
                mark,
            },
            keptUntil: Date.now() / 1000 + 172_800,
        },
        problem: null,
    });

    function add(pieces: number): void {
        act(() => {
            void order.addDish(
                { choices: [], dishId: 'ayran', pieces },
                sampleSeenDish('ayran', { priceCents: 215 }),
            );
        });
    }

    it('stands in a cart that does not exist yet, with its price', async () => {
        await open(0);
        const answer = answers();
        add(2);
        expect(cart.cart).toBeNull();
        expect(cart.shown?.lines).toMatchObject([
            { name: 'ayran', pieceCents: 215, pieces: 2, totalCents: 430 },
        ]);
        expect(cart.shown?.amounts.total.netCents).toBe(430);
        expect(cart.waitsForTotal).toBe(false);
        expect(cart.waitsForVat).toBe(true);
        await answer(withLine('line_9', 2));
        expect(cart.shown).toBe(cart.cart);
    });

    it('keeps its place on the page when its real id comes', async () => {
        await open(0);
        const answer = answers();
        add(1);
        const [shown] = cart.shown?.lines ?? [];
        await answer(withLine('line_9', 1));
        expect(cart.shownKeys.get('line_9')).toBe(shown?.id);
    });

    it('takes more before the shop answered', async () => {
        await open(0);
        const answer = answers();
        add(1);
        const id = cart.shown?.lines[0]?.id ?? '';
        actions.submitWish.mockResolvedValueOnce(withLine('line_9', 3));
        act(() => {
            void cart.cartClient.wantLine(id, 3);
        });
        expect(cart.count).toBe(3);
        await answer(withLine('line_9', 1));
        expect(cart.count).toBe(3);
        await pass(JOIN_MS);
        expect(actions.submitWish.mock.lastCall?.[0].wish).toEqual({
            change: { lineId: 'line_9', pieces: 3 },
            kind: 'change_line',
        });
    });

    it('sends nothing for a line that the shop refused', async () => {
        await open(0);
        const answer = answers();
        add(1);
        const lineId = cart.shown?.lines[0]?.id ?? '';
        act(() => {
            void cart.cartClient.change({ kind: 'remove_line', lineId });
        });
        await answer({
            kept: null,
            problem: { code: 'not_allowed', values: {} },
        });
        expect(actions.submitWish).toHaveBeenCalledOnce();
        expect(cart.count).toBe(0);
    });

    it('goes back alone when it is refused between two others', async () => {
        await open(1);
        const [first, second, third] = [answers(), answers(), answers()];
        const press = (dishId: string): void => {
            act(() => {
                void order.addDish(
                    { choices: [], dishId, pieces: 1 },
                    sampleSeenDish(dishId),
                );
            });
        };
        press('ayran');
        press('soep');
        press('friet');
        expect(cart.count).toBe(4);
        await first(kept(2));
        expect(cart.count).toBe(4);
        await second({
            ...kept(2),
            problem: { code: 'not_allowed', values: {} },
        });
        expect(cart.count).toBe(3);
        expect(cart.shown?.lines.map(({ dishId }) => dishId)).toEqual([
            'kapsalon',
            'friet',
        ]);
        await third(kept(3));
        expect(cart.count).toBe(3);
    });

    it('waits for the total when a welcome offer may come', async () => {
        writeCookie('__Host-mino_welcome', 'visit', 1000);
        vi.spyOn(document, 'cookie', 'get').mockReturnValue(
            '__Host-mino_welcome=visit',
        );
        await open(0);
        answers();
        add(1);
        expect(cart.waitsForTotal).toBe(true);
        expect(cart.waitsForGoods).toBe(false);
        vi.restoreAllMocks();
    });

    it('shows a package as soon as its dishes are known', async () => {
        await open(0);
        answers();
        const { promise, resolve } =
            Promise.withResolvers<ReturnType<typeof sampleSeenPackage>>();
        act(() => {
            void order.addPackage(
                {
                    items: [{ choices: [], itemId: 'item-one' }],
                    packageId: 'feest',
                    pieces: 1,
                },
                promise,
            );
        });
        expect(cart.count).toBe(1);
        expect(cart.waitsForGoods).toBe(true);
        await act(async () => {
            resolve(sampleSeenPackage('feest'));
        });
        expect(cart.count).toBe(1);
        expect(cart.shown?.packages).toMatchObject([
            { dishesCents: 3000, savingCents: 300, totalCents: 2700 },
        ]);
    });
});

describe('an older answer', () => {
    it('never comes over a press', async () => {
        await open(1);
        const { promise, resolve } = Promise.withResolvers<CartAnswer>();
        askCartNow.mockReturnValueOnce(promise);
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await pass(0);
        actions.submitWish.mockResolvedValue(kept(2));
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 2);
        });
        await pass(JOIN_MS);
        await act(async () => {
            resolve(kept(1));
        });
        await pass(0);
        expect(cart.count).toBe(2);
    });

    it('of the checkout is left alone after a press', async () => {
        await open(1);
        const { promise, resolve } = Promise.withResolvers<{
            cart: ReadCart;
        }>();
        const following = cart.cartClient.follow(() => promise);
        actions.submitWish.mockResolvedValue(kept(2));
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 2);
        });
        await pass(JOIN_MS);
        await act(async () => {
            resolve({ cart: { kept: kept(1).kept ?? null, problem: null } });
            await following;
        });
        expect(cart.count).toBe(2);
    });

    it('is not asked while an order is sent', async () => {
        await open(1);
        const letGo = cart.cartClient.hold();
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await pass(0);
        expect(askCartNow).toHaveBeenCalledOnce();
        letGo();
        askCartNow.mockResolvedValue(kept(1));
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await pass(0);
        expect(askCartNow).toHaveBeenCalledTimes(2);
    });
});

it('reads the cart again when somebody else signed in', async () => {
    await open(1);
    askCartNow.mockResolvedValue(kept(1));
    writeCookie('mino_signed_in', 'other', 1000);
    act(() => {
        window.dispatchEvent(new Event('focus'));
    });
    await pass(0);
    expect(askCartNow).toHaveBeenCalledTimes(2);
    writeCookie('mino_signed_in', '', -1);
});

describe('the cart of the customer before', () => {
    const signIn = (mark: string) => {
        writeCookie('mino_signed_in', mark, 1000);
    };
    const look = () =>
        act(() => {
            window.dispatchEvent(new Event('focus'));
        });

    beforeEach(() => {
        signIn('one');
    });

    afterEach(() => {
        writeCookie('mino_signed_in', '', -1);
    });

    it('goes away before the answer, and also when none comes', async () => {
        await open(1);
        expect(cart.cart?.lines).toHaveLength(1);
        askCartNow.mockRejectedValueOnce(new Error('away'));
        signIn('two');
        look();
        expect(cart.cart).toBeNull();
        await pass(0);
        expect(cart.cart).toBeNull();
        expect(cart.shown).toBeNull();
    });

    it('never comes back with a late answer', async () => {
        await open(1);
        const late = Promise.withResolvers<CartAnswer>();
        askCartNow.mockReturnValueOnce(late.promise);
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await pass(0);
        askCartNow.mockResolvedValueOnce(kept(3));
        signIn('two');
        look();
        await pass(0);
        await act(async () => {
            late.resolve(kept(1));
        });
        await pass(0);
        expect(cart.count).toBe(3);
        expect(cart.hasFailed).toBe(false);
    });

    it('is not kept when the answer finds somebody else', async () => {
        await open(1);
        askCartNow.mockImplementationOnce(() => {
            signIn('two');
            return Promise.resolve(kept(1));
        });
        askCartNow.mockResolvedValueOnce(kept(3));
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await pass(0);
        expect(cart.count).toBe(3);
    });

    it('gets no waiting press of that customer', async () => {
        await open(1);
        const slow = Promise.withResolvers<CartAnswer>();
        actions.submitWish.mockReturnValueOnce(slow.promise);
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 2);
        });
        await pass(JOIN_MS);
        act(() => {
            void order.setAmount(sampleSeenDish('friet'), 1);
        });
        askCartNow.mockResolvedValueOnce(kept(3));
        signIn('two');
        setCookie('3.3');
        look();
        expect(cart.shown).toBeNull();
        expect(cart.count).toBe(3);
        await act(async () => {
            slow.resolve(kept(2));
        });
        await pass(JOIN_MS);
        expect(actions.submitWish).toHaveBeenCalledOnce();
        expect(cart.count).toBe(3);
    });
});

it('asks a signed-in customer for the cart once', async () => {
    writeCookie('mino_signed_in', 'one', 1000);
    await open(1);
    act(() => {
        window.dispatchEvent(new Event('focus'));
    });
    await pass(0);
    expect(askCartNow).toHaveBeenCalledOnce();
    writeCookie('mino_signed_in', '', -1);
});

it('counts a press before it can work out the rest', async () => {
    await open(1, false);
    actions.submitWish.mockReturnValue(new Promise(() => undefined));
    act(() => {
        void order.addDish(
            { choices: [], dishId: 'ayran', pieces: 2 },
            sampleSeenDish('ayran'),
        );
    });
    expect(cart.count).toBe(3);
    await act(() => vi.dynamicImportSettled());
    expect(cart.count).toBe(3);
    expect(cart.shown?.lines).toHaveLength(2);
});

describe('a page that brings its own cart', () => {
    beforeEach(() => {
        address.path = '/winkelmandje/';
        setCookie('2.2');
    });

    afterEach(() => {
        address.path = '/menu/';
    });

    async function start(): Promise<void> {
        render(
            <WithQuery>
                <CartProvider depositMode="off">
                    <Page />
                </CartProvider>
            </WithQuery>,
        );
        await pass(0);
    }

    it('is not asked for it, and shows the number of the cookie', async () => {
        await start();
        expect(askCartNow).not.toHaveBeenCalled();
        expect(cart.count).toBe(2);
        act(() => {
            cart.cartClient.take(kept(2));
            cart.cartClient.open(kept(2));
        });
        await pass(0);
        expect(askCartNow).not.toHaveBeenCalled();
    });

    it('keeps showing a press that came along to that page', async () => {
        address.path = '/menu/';
        setCookie('', -1);
        const { rerender } = render(
            <CartProvider depositMode="off">
                <Page />
            </CartProvider>,
            { wrapper: WithQuery },
        );
        fireEvent.keyDown(document.body);
        await act(() => vi.dynamicImportSettled());
        actions.submitWish.mockReturnValue(new Promise(() => undefined));
        act(() => {
            void order.addDish(
                { choices: [], dishId: 'ayran', pieces: 2 },
                sampleSeenDish('ayran'),
            );
        });
        address.path = '/winkelmandje/';
        rerender(
            <CartProvider depositMode="off">
                <Page />
            </CartProvider>,
        );
        act(() => {
            cart.cartClient.open({ kept: null, problem: null });
        });
        await pass(0);
        expect(cart.shown?.lines).toHaveLength(1);
        expect(cart.count).toBe(2);
    });

    it('reads first when somebody presses before that', async () => {
        await start();
        askCartNow.mockResolvedValue(kept(2));
        actions.submitWish.mockResolvedValue(kept(3));
        act(() => {
            void order.setAmount(sampleSeenDish('kapsalon'), 1);
        });
        await pass(JOIN_MS);
        expect(actions.submitWish.mock.lastCall?.[0].wish).toMatchObject({
            change: { pieces: 3 },
        });
    });
});
