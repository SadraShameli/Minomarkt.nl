import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Messages from '~/components/messages';
import type { CartSnapshot, CartStore } from '~/features/cart/cart-store';
import { useWaitingLinks } from '~/features/cart/waiting-link';

import { EXAMPLE_CART } from '../checkout/example-cart';

const { push, showMessage } = vi.hoisted(() => ({
    push: vi.fn(),
    showMessage: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('~/components/messages', async (original) => ({
    ...(await original<typeof Messages>()),
    showMessage,
}));

const change = vi.fn();
const settled = vi.fn();
const opened = vi.fn();
let state: Pick<CartSnapshot, 'askedOrder' | 'cart' | 'count' | 'isChanging'>;

function Page() {
    const store: Pick<CartStore, 'change' | 'read' | 'settled'> = {
        change,
        read: () => ({
            amounts: new Map(),
            busyIds: [],
            isWaiting: state.isChanging,
            orderAddress: null,
            shown: null,
            startedWith: null,
            waitsForGoods: false,
            waitsForTotal: false,
            ...state,
        }),
        settled,
    };
    useWaitingLinks(store as CartStore);
    return (
        <>
            {['/winkelmandje/', '/afrekenen/', '/menu/'].map((address) => (
                <a
                    href={address}
                    key={address}
                    onClick={(event) => {
                        opened(event.defaultPrevented);
                        event.preventDefault();
                    }}
                >
                    {address}
                </a>
            ))}
        </>
    );
}

async function press(name: string, how: object = {}): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('link', { name }), how);
        await vi.advanceTimersByTimeAsync(0);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    state = {
        askedOrder: null,
        cart: EXAMPLE_CART,
        count: 1,
        isChanging: true,
    };
    change.mockResolvedValue(EXAMPLE_CART);
    settled.mockResolvedValue(true);
    render(<Page />);
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

describe('links to the cart and the checkout', () => {
    it.each([
        ['/winkelmandje/', '/winkelmandje/'],
        ['/afrekenen/', '/afrekenen/'],
    ])('%s follows the change', async (link, to) => {
        await press(link);
        expect(opened).toHaveBeenCalledWith(true);
        expect(push).toHaveBeenCalledWith(to);
    });

    it('stays when the change was refused', async () => {
        settled.mockResolvedValue(false);
        await press('/afrekenen/');
        expect(push).not.toHaveBeenCalled();
    });

    it('does not open the checkout of an empty cart', async () => {
        state = { ...state, count: 0 };
        await press('/afrekenen/');
        expect(push).not.toHaveBeenCalled();
        await press('/winkelmandje/');
        expect(push).toHaveBeenCalledWith('/winkelmandje/');
    });

    it('says that it takes too long after 20 seconds', async () => {
        settled.mockReturnValue(new Promise(() => undefined));
        await press('/afrekenen/');
        await act(() => vi.advanceTimersByTimeAsync(20_000));
        expect(push).not.toHaveBeenCalled();
        expect(showMessage.mock.lastCall?.[0]).toMatchObject({
            text: 'Dit duurt te lang. Controleer je internet en probeer het opnieuw.',
        });
    });

    it('waits as long as the customer thinks about a question', async () => {
        const { promise, resolve } = Promise.withResolvers<boolean>();
        settled.mockReturnValue(promise);
        state = {
            ...state,
            askedOrder: { address: '/order/', choose: vi.fn() },
        };
        await press('/winkelmandje/');
        await act(() => vi.advanceTimersByTimeAsync(20_000));
        expect(showMessage).not.toHaveBeenCalled();
        await act(async () => {
            resolve(true);
        });
        expect(push).toHaveBeenCalledWith('/winkelmandje/');
    });

    it('works as normal without a change', async () => {
        state = { ...state, isChanging: false };
        await press('/afrekenen/');
        expect(opened).toHaveBeenCalledWith(false);
        expect(settled).not.toHaveBeenCalled();
    });

    it.each([{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }])(
        'leaves a new tab to the browser: %o',
        async (how) => {
            await press('/winkelmandje/', how);
            expect(opened).toHaveBeenCalledWith(false);
        },
    );

    it('leaves other links alone', async () => {
        await press('/menu/');
        expect(opened).toHaveBeenCalledWith(false);
    });

    it('opens an unpaid order again before the checkout', async () => {
        state = {
            ...state,
            cart: {
                ...EXAMPLE_CART,
                openOrder: { address: '/order/', heldUntil: null },
            },
            isChanging: false,
        };
        await press('/afrekenen/');
        expect(change).toHaveBeenCalledWith({ kind: 'open_order' });
        expect(push).toHaveBeenCalledWith('/afrekenen/');
    });
});
