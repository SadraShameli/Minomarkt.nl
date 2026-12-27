import { beforeEach, expect, it, vi } from 'vitest';

import { whenSignedIn } from '~/features/account/server/when-signed-in';

const { readSession } = vi.hoisted(() => ({ readSession: vi.fn() }));

vi.mock('~/server/session', () => ({ readSession }));

const read = vi.fn(async () => ({ total: 2 }));

beforeEach(() => {
    read.mockClear();
});

it('asks for the own data of somebody who is signed in', async () => {
    readSession.mockResolvedValue('invented-token');
    await expect(whenSignedIn(read)).resolves.toEqual({ total: 2 });
});

it('asks nothing for a guest', async () => {
    readSession.mockResolvedValue(null);
    await expect(whenSignedIn(read)).resolves.toEqual({
        code: 'not_allowed',
        values: {},
    });
    expect(read).not.toHaveBeenCalled();
});
