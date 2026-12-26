import type { CartView } from '@minomarkt/shared/shapes/cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CartStore } from '~/features/cart/cart-store';
import { useWaitingLinks } from '~/features/cart/waiting-link';

import { EXAMPLE_CART } from '../checkout/example-cart';

const { push, showMessage } = vi.hoisted(() => ({
    push: vi.fn(),
    showMessage: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('~/components/messages', async (original) => ({
    ...(await original<typeof import('~/components/messages')>()),
    showMessage,
}));

const change = vi.fn();
const settled = vi.fn();
const opened = vi.fn();
let state: { cart: CartView; count: number; isChanging: boolean };

function Page() {
    const store: Pick<CartStore, 'change' | 'read' | 'settled'> = {
        change,
        read: () => ({
            amounts: new Map(),
            busyIds: [],
            changesDishes: false,
            isWaiting: state.isChanging,
            orderAddress: null,
            wishedPieces: new Map(),
            ...state,
        }),
        settled,
    };
    useWaitingLinks(store as CartStore);
    return (
        <>
            {['/cart/', '/afrekenen/', '/menu/'].map((address) => (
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
    state = { cart: EXAMPLE_CART, count: 1, isChanging: true };
    change.mockResolvedValue(EXAMPLE_CART);
    settled.mockResolvedValue(true);
    render(<Page />);
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

describe('links to the cart and the checkout', () => {
    it.each(['/cart/', '/afrekenen/'])('%s follows the change', async (to) => {
        await press(to);
        expect(opened).toHaveBeenCalledWith(true);
        expect(push).toHaveBeenCalledWith(to);
    });

    it('stays when the change was refused', async () => {
        settled.mockResolvedValue(false);
        await press('/afrekenen/');
        expect(push).not.toHaveBeenCalled();
    });

    it('does not open the checkout of an empty cart', async () => {
        state.count = 0;
        await press('/afrekenen/');
        expect(push).not.toHaveBeenCalled();
        await press('/cart/');
        expect(push).toHaveBeenCalledWith('/cart/');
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

    it('works as normal without a change', async () => {
        state.isChanging = false;
        await press('/afrekenen/');
        expect(opened).toHaveBeenCalledWith(false);
        expect(settled).not.toHaveBeenCalled();
    });

    it.each([{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }])(
        'leaves a new tab to the browser: %o',
        async (how) => {
            await press('/cart/', how);
            expect(opened).toHaveBeenCalledWith(false);
        },
    );

    it('leaves other links alone', async () => {
        await press('/menu/');
        expect(opened).toHaveBeenCalledWith(false);
    });

    it('opens an unpaid order again before the checkout', async () => {
        state.isChanging = false;
        state.cart = {
            ...EXAMPLE_CART,
            openOrder: { address: '/order/', heldUntil: null },
        };
        await press('/afrekenen/');
        expect(change).toHaveBeenCalledWith({ kind: 'open_order' });
        expect(push).toHaveBeenCalledWith('/afrekenen/');
    });
});
