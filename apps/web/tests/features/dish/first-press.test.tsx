import { act, render } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { OrderWindowPlace } from '~/features/dish/order-window-place';

const {
    load,
    move,
    window: shop,
} = vi.hoisted(() => ({
    load: vi.fn(),
    move: vi.fn<(go: () => Promise<void>) => void>(),
    window: { isOpen: true },
}));

vi.mock('next/navigation', () => ({ usePathname: () => '/menu/' }));
vi.mock('~/lib/moving', () => ({ useMove: () => move }));
vi.mock('~/features/dish/open-window', () => ({
    closeWindow: vi.fn(),
    followWindow: () => () => undefined,
    OPENER_MARK: 'data-order-opener',
    readWindow: () => shop,
}));
vi.mock('~/features/dish/order-window-part', () => ({
    orderWindow: { follow: () => () => undefined, load, read: () => null },
}));

beforeEach(() => {
    vi.clearAllMocks();
    shop.isOpen = true;
});

it('fades the page until the window is there', async () => {
    const { promise, resolve } = Promise.withResolvers<null>();
    load.mockReturnValue(promise);
    render(<OrderWindowPlace />);
    expect(move).toHaveBeenCalledOnce();
    const end = vi.fn();
    const waited = move.mock.calls[0]?.[0]().then(end);
    await act(async () => undefined);
    expect(end).not.toHaveBeenCalled();
    resolve(null);
    await waited;
    expect(end).toHaveBeenCalledOnce();
});

it('ends the fade when the window cannot be loaded', async () => {
    load.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<OrderWindowPlace />);
    await expect(move.mock.calls[0]?.[0]()).resolves.toBeUndefined();
});

it('leaves the page as it is while no window was asked', () => {
    shop.isOpen = false;
    render(<OrderWindowPlace />);
    expect(move).not.toHaveBeenCalled();
});
