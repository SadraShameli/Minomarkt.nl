import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { SignOut } from '~/features/account/frame/sign-out';

const { endSession, openAddress, showMessage } = vi.hoisted(() => ({
    endSession: vi.fn(),
    openAddress: vi.fn(),
    showMessage: vi.fn(),
}));

vi.mock('~/components/messages', () => ({ showMessage }));
vi.mock('~/features/account/server/actions', () => ({ endSession }));
vi.mock('~/lib/i18n/open-address', () => ({ openAddress }));

function press(): HTMLElement {
    render(<SignOut>Uitloggen</SignOut>);
    const button = screen.getByRole('button', { name: 'Uitloggen' });
    fireEvent.click(button);
    return button;
}

beforeEach(() => {
    vi.resetAllMocks();
});

it('waits until the next page is there, and asks once', async () => {
    const { promise, resolve } = Promise.withResolvers<null>();
    endSession.mockReturnValue(promise);
    const button = press();
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(endSession).toHaveBeenCalledOnce();
    await act(async () => {
        resolve(null);
        await promise;
    });
    expect(openAddress).toHaveBeenCalledOnce();
    expect(button.getAttribute('aria-disabled')).toBe('true');
});

it('can be pressed again after a fault', async () => {
    endSession.mockRejectedValue(new TypeError('Failed to fetch'));
    const button = press();
    await act(async () => undefined);
    expect(showMessage).toHaveBeenCalledOnce();
    expect(openAddress).not.toHaveBeenCalled();
    expect(button.getAttribute('aria-disabled')).toBe('false');
});
