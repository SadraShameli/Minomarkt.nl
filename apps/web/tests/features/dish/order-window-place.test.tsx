import { act, cleanup, render, screen } from '@testing-library/react';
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
    OPENER_MARK: 'data-order-opener',
    readWindow: () => null,
}));
vi.mock('~/features/dish/order-window', () => ({
    OrderWindow: () => <p>Bestelvenster</p>,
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

it('is ready before the first press on a page with an order button', async () => {
    const { container } = render(
        <>
            <button
                data-order-opener="left"
                style={{ display: 'none' }}
                type="button"
            >
                Op de vorige pagina
            </button>
            {shown}
        </>,
    );
    await act(() => vi.dynamicImportSettled());
    expect(container.textContent).toBe('Op de vorige pagina');
    cleanup();
    render(
        <>
            <button data-order-opener="wrap" type="button">
                Bestellen
            </button>
            {shown}
        </>,
    );
    await act(() => vi.dynamicImportSettled());
    expect(screen.getByText('Bestelvenster')).toBeTruthy();
});

it('closes the window when the visitor goes to another page', () => {
    const { rerender } = render(shown);
    place.page = '/winkelmandje/';
    rerender(
        <StrictMode>
            <OrderWindowPlace />
        </StrictMode>,
    );
    expect(closeWindow).toHaveBeenCalledOnce();
});
