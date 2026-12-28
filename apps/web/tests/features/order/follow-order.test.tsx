import { WithQuery } from '@minomarkt/web/tests/with-query';
import { act, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CustomerReviews } from '~/features/measuring';
import { FollowOrder } from '~/features/order/follow-order';
import { followingOf } from '~/features/order/following';
import { OrderRow } from '~/features/order/order-kinds';
import { orderKey } from '~/features/order/order-query';
import type { ShownOrder } from '~/features/order/shown-order';
import { HandedOver } from '~/lib/query/handed-over';
import { createQueryClient } from '~/lib/query/query-client';

type Review = ComponentProps<typeof CustomerReviews>;

const PAGE = '/afrekenen/bestelling-ontvangen/1001/';
const KEY = 'invented-key-1';
const ORDER = { key: KEY, number: '1001' };
const SHORT = 5000;
const LONG = 30_000;

const { asked, askCart, askOrder, reviews, take } = vi.hoisted(() => ({
    askCart: vi.fn(),
    asked: vi.fn(),
    askOrder: vi.fn(),
    reviews: { shown: null as Review | null },
    take: vi.fn(),
}));

vi.mock('~/features/order/ask-order', () => ({ askOrder }));
vi.mock('~/features/order/actions', () => ({
    claimReviewQuestion: asked,
}));
vi.mock('~/features/cart', () => ({ useCart: () => ({ store: { take } }) }));
vi.mock('~/features/cart/server/cart-actions', () => ({ askCart }));
vi.mock('~/features/measuring', () => ({
    CustomerReviews: (props: Review) => {
        reviews.shown = props;
        return null;
    },
}));

vi.mock('~/features/order/whole-order', () => ({
    WholeOrder: ({ shown }: { readonly shown: ShownOrder }) => (
        <h1>{shown.title}</h1>
    ),
}));

function shownIn(row: OrderRow, text: string): ShownOrder {
    return {
        following: followingOf(row),
        isReceived: row >= OrderRow.ReceivedPaid,
        review: {
            mayLeave: true,
            merchantId: '123',
            order: {
                email: 'customer@example.test',
                hasFailed: false,
                number: '1001',
                pickupDay: '2027-01-09',
            },
        },
        spoken: text,
        title: text,
    } as ShownOrder;
}

const AROUND = {
    isSignedIn: false,
    order: ORDER,
    pages: { orderUrl: '/producten/' },
    pictures: {
        coin: null,
        openings: { clock: null, 'filled-bag': null },
        place: null,
        steps: { 'account-phone': null, bag: null, grill: null, wrap: null },
    },
};

let client = createQueryClient();

function page(first: ShownOrder | null) {
    return (
        <WithQuery client={client}>
            <HandedOver
                answers={
                    first === null
                        ? []
                        : [
                              {
                                  answer: first,
                                  queryKey: orderKey(ORDER, null, 'nl'),
                              },
                          ]
                }
                visit={first === null ? 'second' : 'first'}
            >
                <FollowOrder
                    seen={
                        first && {
                            around: AROUND,
                            first: <h1>{first.title}</h1>,
                            owner: null,
                        }
                    }
                >
                    <p>Niet te zien</p>
                </FollowOrder>
            </HandedOver>
        </WithQuery>
    );
}

function follow(first: ShownOrder) {
    client = createQueryClient();
    return render(page(first));
}

const WAITING = shownIn(OrderRow.PaymentOpen, 'Wachten');
const RECEIVED = shownIn(OrderRow.ReceivedPaid, 'Geplaatst');
const READY = shownIn(OrderRow.Ready, 'Klaar');

async function pass(ms: number): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

function showTab(state: DocumentVisibilityState): void {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    askCart.mockResolvedValue({ kept: null, problem: null });
    window.history.replaceState(null, '', `${PAGE}?code=${KEY}`);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('how often an order is asked again', () => {
    it.each([
        [OrderRow.PaymentBeingMade, SHORT, 24],
        [OrderRow.PaymentOpen, SHORT, 24],
        [OrderRow.ReceivedPaid, LONG, null],
        [OrderRow.PaidWhenFull, LONG, null],
        [OrderRow.Ready, LONG, null],
    ])('row %i', (row, pauseMs, mostQuestions) => {
        expect(followingOf(row)).toEqual({ mostQuestions, pauseMs });
    });

    it.each([
        OrderRow.PaymentFailed,
        OrderRow.ExpiredBankChecks,
        OrderRow.PickedUp,
        OrderRow.CancelledUnpaid,
    ])('not in row %i', (row) => {
        expect(followingOf(row)).toBeNull();
    });
});

describe('following an order', () => {
    it('asks every 5 seconds, and stops after 2 minutes', async () => {
        askOrder.mockResolvedValue(WAITING);
        follow(WAITING);
        await pass(SHORT);
        expect(askOrder).toHaveBeenCalledExactlyOnceWith(
            ORDER,
            null,
            expect.anything(),
        );
        for (let question = 0; question < 40; question += 1) {
            await pass(SHORT);
        }
        expect(askOrder).toHaveBeenCalledTimes(24);
    });

    it('shows a new state, reads it once and empties the cart', async () => {
        askOrder.mockResolvedValue(RECEIVED);
        follow(WAITING);
        await pass(SHORT);
        expect(screen.getByRole('heading').textContent).toBe('Geplaatst');
        expect(
            screen.getByText('Geplaatst', { selector: '[aria-live]' }),
        ).toBeDefined();
        expect(take).toHaveBeenCalledOnce();
        await pass(LONG);
        expect(askOrder).toHaveBeenCalledTimes(2);
        expect(take).toHaveBeenCalledOnce();
    });

    it('says nothing while nothing changes', async () => {
        askOrder.mockResolvedValue(RECEIVED);
        follow(RECEIVED);
        await pass(LONG);
        expect(document.querySelector('[aria-live]')?.textContent).toBe('');
        expect(askCart).not.toHaveBeenCalled();
    });

    it('keeps the order when no answer comes', async () => {
        askOrder.mockRejectedValueOnce(new Error('The site got status 503.'));
        askOrder.mockRejectedValueOnce(new Error('no network'));
        askOrder.mockResolvedValue(READY);
        follow(RECEIVED);
        await pass(LONG);
        await pass(LONG);
        expect(screen.getByRole('heading').textContent).toBe('Geplaatst');
        await pass(LONG);
        expect(screen.getByRole('heading').textContent).toBe('Klaar');
    });

    it('waits in a hidden tab, and asks at once when it is seen', async () => {
        askOrder.mockResolvedValue(READY);
        follow(RECEIVED);
        showTab('hidden');
        await pass(4 * LONG);
        expect(askOrder).not.toHaveBeenCalled();
        showTab('visible');
        await pass(0);
        expect(askOrder).toHaveBeenCalledOnce();
    });
});

describe('the page without the key in the address', () => {
    it('keeps the key in the history and goes on with it', async () => {
        askOrder.mockResolvedValue(READY);
        const { rerender } = follow(RECEIVED);
        reviews.shown?.cleanAddress();
        expect(window.location.search).toBe('');
        expect(JSON.stringify(window.history.state)).toContain(KEY);
        window.history.replaceState({ other: 1 }, '');
        rerender(page(null));
        expect(screen.queryByText('Niet te zien')).toBeNull();
        await pass(LONG);
        expect(askOrder).toHaveBeenCalledWith(
            ORDER,
            null,
            expect.anything(),
        );
        expect(window.history.state).toMatchObject({ other: 1 });
        expect(JSON.stringify(window.history.state)).toContain(KEY);
    });

    it('puts the key back after a reload', () => {
        window.history.replaceState({ minoOrderKey: KEY }, '', PAGE);
        const replace = vi
            .spyOn(window.location, 'replace')
            .mockImplementation(() => undefined);
        render(page(null));
        expect(String(replace.mock.calls[0]?.[0])).toContain(
            `${PAGE}?code=${KEY}`,
        );
    });

    it('leaves the page alone when there is no key to put back', () => {
        window.history.replaceState(null, '', PAGE);
        const replace = vi
            .spyOn(window.location, 'replace')
            .mockImplementation(() => undefined);
        render(page(null));
        expect(screen.getByText('Niet te zien')).toBeDefined();
        expect(replace).not.toHaveBeenCalled();
    });
});
