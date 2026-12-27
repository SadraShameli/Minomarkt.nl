import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GENERAL_FAULT } from '~/components/problem-text/general';
import {
    OrderAgainButton,
    OrderAgainFromLink,
    OrderAgainMessages,
} from '~/features/order-again';

const { showMessage, submitOrderAgain } = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitOrderAgain: vi.fn<(sent: { readonly key: string }) => unknown>(),
}));

vi.mock('~/components/messages', () => ({ showMessage }));
vi.mock('~/features/order-again/actions', () => ({ submitOrderAgain }));

const assign = vi.fn();
const replace = vi.fn();
const ORDER = { key: null, number: '1042' };
const ADDED = { kind: 'success', text: '2 producten opnieuw toegevoegd.' };

beforeEach(() => {
    vi.stubGlobal('location', { assign, replace });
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
    const [first, second] = submitOrderAgain.mock.calls.map(
        ([sent]) => sent.key,
    );
    expect(second).toBeDefined();
    expect(second).toBe(first);
});

it('stays on the page while it is unknown what happened', async () => {
    submitOrderAgain.mockResolvedValue(null);
    render(<OrderAgainButton order={ORDER}>Opnieuw</OrderAgainButton>);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() =>
        expect(showMessage).toHaveBeenCalledExactlyOnceWith({
            kind: 'error',
            text: GENERAL_FAULT,
        }),
    );
    expect(assign).not.toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
});

it('takes the place of the link, so Back does not order again', async () => {
    submitOrderAgain.mockResolvedValue([ADDED]);
    render(<OrderAgainFromLink order={ORDER} />);
    await waitFor(() =>
        expect(replace).toHaveBeenCalledExactlyOnceWith('/cart/'),
    );
    expect(assign).not.toHaveBeenCalled();
    expect(submitOrderAgain).toHaveBeenCalledOnce();
});

it('knows a link that is loaded again before the answer', async () => {
    submitOrderAgain.mockReturnValueOnce(new Promise(() => undefined));
    const { unmount } = render(<OrderAgainFromLink order={ORDER} />);
    await waitFor(() => expect(submitOrderAgain).toHaveBeenCalledOnce());
    unmount();

    submitOrderAgain.mockResolvedValue([ADDED]);
    render(<OrderAgainFromLink order={ORDER} />).unmount();
    await waitFor(() => expect(replace).toHaveBeenCalledOnce());
    render(<OrderAgainFromLink order={ORDER} />);
    await waitFor(() => expect(replace).toHaveBeenCalledTimes(2));
    const [first, second, later] = submitOrderAgain.mock.calls.map(
        ([sent]) => sent.key,
    );
    expect(second).toBe(first);
    expect(later).not.toBe(first);
});
