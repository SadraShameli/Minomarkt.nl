import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { RememberOffer } from '~/features/cart/welcome/remember-offer';

const { cartClient } = vi.hoisted(() => ({
    cartClient: { change: vi.fn(), read: vi.fn(), settled: vi.fn() },
}));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ cartClient }),
}));

const VISIT = '__Host-mino_welcome';
const CART = { ...EXAMPLE_CART, openOrder: null };

let cookies: string;
let visibility: DocumentVisibilityState;

async function open(): Promise<void> {
    await act(async () => {
        render(<RememberOffer days={{ cartDays: 2, cartDaysAccount: 7 }} />);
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
    cookies = '';
    vi.spyOn(document, 'cookie', 'get').mockImplementation(() => cookies);
    vi.spyOn(document, 'cookie', 'set').mockImplementation((cookie) => {
        cookies = cookie;
    });
    cartClient.settled.mockResolvedValue(true);
    cartClient.read.mockReturnValue({ cart: CART });
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    Reflect.deleteProperty(document, 'prerendering');
});

it('remembers the offer once', async () => {
    await open();
    await tell('visibilitychange');
    expect(cartClient.change).toHaveBeenCalledExactlyOnceWith({
        kind: 'remember_welcome',
    });
});

it('waits until a page that was loaded ahead is shown', async () => {
    Reflect.defineProperty(document, 'prerendering', {
        configurable: true,
        value: true,
    });
    await open();
    expect(cartClient.change).not.toHaveBeenCalled();
    expect(cookies).toBe('');

    Reflect.deleteProperty(document, 'prerendering');
    await tell('prerenderingchange');
    expect(cartClient.change).toHaveBeenCalledOnce();
});

it('waits in a tab in the background', async () => {
    visibility = 'hidden';
    await open();
    expect(cartClient.change).not.toHaveBeenCalled();
    visibility = 'visible';
    await tell('visibilitychange');
    expect(cartClient.change).toHaveBeenCalledOnce();
});

it('keeps the visit at once, also without a cart', async () => {
    cartClient.settled.mockReturnValue(new Promise(() => undefined));
    await open();
    expect(cookies).toMatch(
        /^__Host-mino_welcome=[\da-f-]{36}; Max-Age=172800; Path=\//,
    );
    expect(cartClient.change).not.toHaveBeenCalled();
});

it('leaves the visit that the server kept as it is', async () => {
    cookies = `${VISIT}=visit-0001`;
    await open();
    expect(cookies).toBe(`${VISIT}=visit-0001`);
});

it('changes nothing while there is no cart', async () => {
    cartClient.read.mockReturnValue({ cart: null });
    await open();
    expect(cartClient.change).not.toHaveBeenCalled();
});

it('leaves an order alone that is not paid yet', async () => {
    cartClient.read.mockReturnValue({
        cart: {
            ...EXAMPLE_CART,
            openOrder: { address: '/order/', heldUntil: null },
        },
    });
    await open();
    expect(cartClient.change).not.toHaveBeenCalled();
});
