import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { submitNewPassword } from '~/features/account/password/actions';

const mocks = vi.hoisted(() => ({
    askPasswordLink: vi.fn(),
    clearLinkCode: vi.fn(),
    enterSession: vi.fn(),
    readLinkCode: vi.fn(),
    setPassword: vi.fn(),
}));

vi.mock('~/features/account/link/link-cookie', () => mocks);
vi.mock('~/features/account/server/start-session', () => mocks);
vi.mock('~/server/shop', () => mocks);

const SESSION = { keepUntil: null, token: 'invented' };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.readLinkCode.mockResolvedValue('invented-code');
});

it('signs in with the cart after a new password', async () => {
    mocks.setPassword.mockResolvedValue(SESSION);
    expect(await submitNewPassword('een lang wachtwoord')).toEqual({
        received: true,
    });
    expect(mocks.enterSession).toHaveBeenCalledExactlyOnceWith(SESSION);
    expect(mocks.clearLinkCode).toHaveBeenCalledOnce();
});

it('signs nobody in with a dead link', async () => {
    const dead = { code: ProblemCode.LinkUsed, values: {} };
    mocks.setPassword.mockResolvedValue(dead);
    expect(await submitNewPassword('een lang wachtwoord')).toEqual(dead);
    expect(mocks.enterSession).not.toHaveBeenCalled();
});
