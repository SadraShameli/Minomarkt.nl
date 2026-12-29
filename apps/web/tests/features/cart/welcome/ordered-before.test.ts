import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { hasOrderedBefore } from '~/features/cart/welcome/ordered-before';

const { readOrderedBefore, readSession } = vi.hoisted(() => ({
    readOrderedBefore: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({ readOrderedBefore }));

beforeEach(() => {
    readSession.mockResolvedValue('token');
});

afterEach(() => {
    vi.resetAllMocks();
});

it('asks nothing for a guest', async () => {
    readSession.mockResolvedValue(null);
    expect(await hasOrderedBefore()).toBe(false);
    expect(readOrderedBefore).not.toHaveBeenCalled();
});

it.each([
    [{ orderedBefore: true }, true],
    [{ orderedBefore: false }, false],
    [{ code: 'busy', values: {} }, false],
])('takes %o for %o', async (answer, expected) => {
    readOrderedBefore.mockResolvedValue(answer);
    expect(await hasOrderedBefore()).toBe(expected);
});
