import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { hasSessionEnded } from '~/features/account/server/actions';

const { readCustomer, readSession } = vi.hoisted(() => ({
    readCustomer: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('~/features/account/server/start-session', () => ({
    keepSession: vi.fn(),
}));
vi.mock('~/server/session', () => ({ clearSession: vi.fn(), readSession }));
vi.mock('~/server/shop', () => ({ readCustomer }));

beforeEach(() => {
    vi.resetAllMocks();
    readSession.mockResolvedValue('invented-token');
});

it('has not ended while the shop knows the same customer', async () => {
    readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
    await expect(hasSessionEnded('cus_1')).resolves.toBe(false);
});

it('has ended when somebody else is signed in', async () => {
    readCustomer.mockResolvedValue({ customer: { id: 'cus_2' } });
    await expect(hasSessionEnded('cus_1')).resolves.toBe(true);
});

it.each([
    [ProblemCode.NotAllowed, true],
    [ProblemCode.Busy, false],
])('answers %s of the shop with %s', async (code, hasEnded) => {
    readCustomer.mockResolvedValue({ code, values: {} });
    await expect(hasSessionEnded('cus_1')).resolves.toBe(hasEnded);
});

it('has ended without a cookie, and asks the shop nothing', async () => {
    readSession.mockResolvedValue(null);
    await expect(hasSessionEnded('cus_1')).resolves.toBe(true);
    expect(readCustomer).not.toHaveBeenCalled();
});
