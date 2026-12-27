import { ProblemCode } from '@minomarkt/shared/problems';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

function pressSignOut(): void {
    render(
        <PageOf customerId="cus_1">
            <SignOut>Uitloggen</SignOut>
        </PageOf>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Uitloggen' }));
}

beforeEach(() => {
    vi.stubGlobal('location', { assign });
    window.sessionStorage.clear();
    window.sessionStorage.setItem(
        'mino-checkout-draft',
        '{"note":"Zonder ui","owner":null}',
    );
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
    pressSignOut();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(address));
    expect(endSession).toHaveBeenCalledExactlyOnceWith('cus_1');
    expect(window.sessionStorage).toHaveLength(0);
});

it('keeps what was typed when signing out did not work', async () => {
    endSession.mockRejectedValue(new Error('Offline'));
    pressSignOut();
    await waitFor(() => expect(showMessage).toHaveBeenCalledOnce());
    expect(assign).not.toHaveBeenCalled();
    expect(window.sessionStorage).toHaveLength(1);
});
