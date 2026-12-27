import { ProblemCode } from '@minomarkt/shared/problems';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PageOf } from '~/features/account/frame/page-owner';
import { SignOut } from '~/features/account/frame/sign-out';

const { endSession, showMessage } = vi.hoisted(() => ({
    endSession: vi.fn(),
    showMessage: vi.fn(),
}));

vi.mock('~/components/messages', () => ({ showMessage }));
vi.mock('~/features/account/server/actions', () => ({ endSession }));

const assign = vi.fn();

function press(): HTMLElement {
    render(
        <PageOf customerId="cus_1">
            <SignOut>Uitloggen</SignOut>
        </PageOf>,
    );
    const button = screen.getByRole('button', { name: 'Uitloggen' });
    fireEvent.click(button);
    return button;
}

beforeEach(() => {
    vi.stubGlobal('location', { assign });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

it.each([
    ['the sign-in', { received: true }, '/account/'],
    [
        'the home page when somebody else is signed in',
        { code: ProblemCode.ChangedMeanwhile, values: {} },
        '/',
    ],
])('says whose page it is and opens %s', async (_, answer, address) => {
    endSession.mockResolvedValue(answer);
    press();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(address));
    expect(endSession).toHaveBeenCalledExactlyOnceWith('cus_1');
});

it('waits until the next page is there, and asks once', async () => {
    const { promise, resolve } = Promise.withResolvers<object>();
    endSession.mockReturnValue(promise);
    const button = press();
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(endSession).toHaveBeenCalledOnce();
    await act(async () => {
        resolve({ received: true });
        await promise;
    });
    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
    expect(button.getAttribute('aria-disabled')).toBe('true');
});

it('can be pressed again after a fault', async () => {
    endSession.mockRejectedValue(new TypeError('Failed to fetch'));
    const button = press();
    await waitFor(() => expect(showMessage).toHaveBeenCalledOnce());
    expect(assign).not.toHaveBeenCalled();
    await waitFor(() =>
        expect(button.getAttribute('aria-disabled')).toBe('false'),
    );
});
