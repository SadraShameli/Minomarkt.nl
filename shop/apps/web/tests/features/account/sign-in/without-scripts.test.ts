import { ProblemCode } from '@minomarkt/shared/problems';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { beforeEach, expect, it, vi } from 'vitest';

import {
    NOTHING_SENT,
    SignInWay,
    WAY_FIELD,
} from '~/features/account/sign-in/sign-in-state';
import { signInWithoutScripts } from '~/features/account/sign-in/without-scripts';

const mocks = vi.hoisted(() => ({
    goWithMessages: vi.fn(),
    submitPassword: vi.fn(),
    submitSignInLink: vi.fn(),
}));

vi.mock('~/components/messages/pass-messages', () => mocks);
vi.mock('~/features/account/sign-in/actions', () => mocks);

const EMAIL = 'noor@example.test';

function send(
    fields: Readonly<Record<string, string>>,
    address: string | null = null,
) {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        data.set(name, value);
    }
    data.set('address', address ?? '');
    data.set('returnTo', AccountPlace.Dashboard);
    return signInWithoutScripts(NOTHING_SENT, data);
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.submitPassword.mockResolvedValue({ received: true });
    mocks.submitSignInLink.mockResolvedValue({ received: true });
});

it('sends a link', async () => {
    expect((await send({ email: EMAIL })).isSent).toBe(true);
    expect(mocks.submitSignInLink).toHaveBeenCalledExactlyOnceWith({
        email: EMAIL,
        returnTo: AccountPlace.Dashboard,
    });
});

it('keeps a wrong address and says what is wrong', async () => {
    expect(await send({ email: 'noor' })).toMatchObject({
        email: 'noor',
        fault: {
            field: 'email',
            text: 'Vul een geldig e-mailadres in.',
        },
        isSent: false,
    });
    expect(mocks.submitSignInLink).not.toHaveBeenCalled();
});

it('shows the password without sending anything', async () => {
    expect(
        await send({ email: EMAIL, [WAY_FIELD]: SignInWay.ShowPassword }),
    ).toMatchObject({ email: EMAIL, isPasswordShown: true });
    expect(mocks.submitSignInLink).not.toHaveBeenCalled();
});

it.each([
    ['/account/adres/', '/account/adres/'],
    [null, '/account/'],
    ['https://elders.example.test/', '/account/'],
    ['//elders.example.test/', '/account/'],
])('goes from %s to %s with the right password', async (asked, address) => {
    await send(
        {
            email: EMAIL,
            password: 'verzonnen woord',
            staySignedIn: 'on',
            [WAY_FIELD]: SignInWay.Password,
        },
        asked,
    );
    expect(mocks.submitPassword).toHaveBeenCalledExactlyOnceWith({
        email: EMAIL,
        password: 'verzonnen woord',
        staySignedIn: true,
    });
    expect(mocks.goWithMessages).toHaveBeenCalledExactlyOnceWith(
        address,
        [],
    );
});

it('stays with the password after a wrong one, and never sends it back', async () => {
    mocks.submitPassword.mockResolvedValue({
        code: ProblemCode.SignInFailed,
        values: {},
    });
    const state = await send({
        email: EMAIL,
        password: 'verzonnen woord',
        [WAY_FIELD]: SignInWay.Password,
    });
    expect(state).toMatchObject({
        fault: { field: 'password' },
        isPasswordShown: true,
    });
    expect(JSON.stringify(state)).not.toContain('verzonnen woord');
});
