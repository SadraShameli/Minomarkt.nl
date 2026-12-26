import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    OrderAgainButton,
    OrderAgainMessages,
} from '~/features/order-again';

const { showMessage, submitOrderAgain } = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitOrderAgain: vi.fn(),
}));

vi.mock('~/components/messages', () => ({ showMessage }));
vi.mock('~/features/order-again/actions', () => ({ submitOrderAgain }));

const assign = vi.fn();
const ORDER = { key: null, number: '1042' };
const ADDED = { kind: 'success', text: '2 producten opnieuw toegevoegd.' };

beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, assign });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    window.sessionStorage.clear();
});

it('goes to the cart, where the messages stay', async () => {
    submitOrderAgain.mockResolvedValue([ADDED]);
    render(<OrderAgainButton order={ORDER}>Opnieuw</OrderAgainButton>);
    const button = screen.getByRole('button', { name: 'Opnieuw' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/cart/'));
    expect(submitOrderAgain).toHaveBeenCalledOnce();

    render(<OrderAgainMessages />);
    expect(showMessage).toHaveBeenCalledExactlyOnceWith({
        ...ADDED,
        source: 'page',
        stays: true,
    });
    expect(window.sessionStorage.length).toBe(0);
});

it('uses the same key again when no answer came', async () => {
    submitOrderAgain.mockRejectedValueOnce(new Error('No answer'));
    submitOrderAgain.mockResolvedValueOnce([]);
    render(<OrderAgainButton order={ORDER}>Opnieuw</OrderAgainButton>);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(showMessage).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
    const [first, second] = submitOrderAgain.mock.calls.map(([sent]) => sent);
    expect(second.key).toBe(first.key);
});
