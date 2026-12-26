import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { RememberOffer } from '~/features/cart/welcome/remember-offer';

import { EXAMPLE_CART } from '../../checkout/example-cart';

const { store } = vi.hoisted(() => ({
    store: { change: vi.fn(), read: vi.fn(), settled: vi.fn() },
}));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ store }),
}));

let visibility: DocumentVisibilityState;

async function open(): Promise<void> {
    await act(async () => {
        render(<RememberOffer />);
        await Promise.resolve();
    });
}

async function tell(event: string): Promise<void> {
    await act(async () => {
        document.dispatchEvent(new Event(event));
        await Promise.resolve();
    });
}

beforeEach(() => {
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
        () => visibility,
    );
    store.settled.mockResolvedValue(true);
    store.read.mockReturnValue({ cart: null });
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    Reflect.deleteProperty(document, 'prerendering');
});

it('remembers the offer once', async () => {
    await open();
    await tell('visibilitychange');
    expect(store.change).toHaveBeenCalledExactlyOnceWith({
        kind: 'remember_welcome',
    });
});

it('waits until a page that was loaded ahead is shown', async () => {
    Reflect.defineProperty(document, 'prerendering', {
        configurable: true,
        value: true,
    });
    await open();
    expect(store.change).not.toHaveBeenCalled();

    Reflect.deleteProperty(document, 'prerendering');
    await tell('prerenderingchange');
    expect(store.change).toHaveBeenCalledOnce();
});

it('waits in a tab in the background', async () => {
    visibility = 'hidden';
    await open();
    expect(store.change).not.toHaveBeenCalled();
    visibility = 'visible';
    await tell('visibilitychange');
    expect(store.change).toHaveBeenCalledOnce();
});

it('asks nothing when the cart knows the offer already', async () => {
    store.read.mockReturnValue({
        cart: {
            ...EXAMPLE_CART,
            welcome: { applied: false, missingCents: 0, remembered: true },
        },
    });
    await open();
    expect(store.change).not.toHaveBeenCalled();
});

it('leaves an order alone that is not paid yet', async () => {
    store.read.mockReturnValue({
        cart: {
            ...EXAMPLE_CART,
            openOrder: { address: '/order/', heldUntil: null },
        },
    });
    await open();
    expect(store.change).not.toHaveBeenCalled();
});
