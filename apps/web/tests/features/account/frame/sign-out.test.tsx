import { ProblemCode } from '@minomarkt/shared/problems';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PageOf } from '~/features/account/frame/page-owner';
import { SignOut } from '~/features/account/frame/sign-out';

const { endSession } = vi.hoisted(() => ({ endSession: vi.fn() }));

vi.mock('~/features/account/server/actions', () => ({ endSession }));

const assign = vi.fn();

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
    render(
        <PageOf customerId="cus_1">
            <SignOut>Uitloggen</SignOut>
        </PageOf>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Uitloggen' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(address));
    expect(endSession).toHaveBeenCalledExactlyOnceWith('cus_1');
});
