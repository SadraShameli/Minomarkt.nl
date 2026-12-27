import { cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { OrderWindowPlace } from '~/features/dish/order-window-place';

const { closeWindow, place } = vi.hoisted(() => ({
    closeWindow: vi.fn(),
    place: { page: '/pakketten/proef/' },
}));

vi.mock('next/navigation', () => ({ usePathname: () => place.page }));
vi.mock('~/features/dish/open-window', () => ({
    closeWindow,
    followWindow: () => () => undefined,
    readWindow: () => null,
}));
vi.mock('~/features/dish/order-window', () => ({ OrderWindow: () => null }));
vi.mock('~/features/dish/window-skeleton', () => ({
    WindowSkeleton: () => null,
}));

const shown = (
    <StrictMode>
        <OrderWindowPlace />
    </StrictMode>
);

afterEach(() => {
    cleanup();
    closeWindow.mockReset();
    place.page = '/pakketten/proef/';
});

it('leaves a window open that was asked before this part had started', () => {
    render(shown);
    expect(closeWindow).not.toHaveBeenCalled();
});

it('closes the window when the visitor goes to another page', () => {
    const { rerender } = render(shown);
    place.page = '/cart/';
    rerender(
        <StrictMode>
            <OrderWindowPlace />
        </StrictMode>,
    );
    expect(closeWindow).toHaveBeenCalledOnce();
});
