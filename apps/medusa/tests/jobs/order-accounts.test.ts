import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, expect, it, vi } from 'vitest';

import { makeForgottenAccounts } from '~/jobs/order-accounts';

const { giveAskedAccount } = vi.hoisted(() => ({ giveAskedAccount: vi.fn() }));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(vi.fn(), { config: job }),
}));
vi.mock('~/workflows/account/make-account-from-order', () => ({
    giveAskedAccount,
}));

const scope = {
    resolve: () => ({
        listOrderRecords: async () => [
            { order_id: 'order_1' },
            { order_id: 'order_2' },
        ],
    }),
} as unknown as MedusaContainer;

beforeEach(() => {
    giveAskedAccount.mockReset().mockResolvedValue(true);
});

it('counts only the accounts that were made', async () => {
    giveAskedAccount.mockResolvedValueOnce(false);
    expect(await makeForgottenAccounts(scope)).toEqual({ made: 1 });
});

it('goes on after a fault, and still fails', async () => {
    giveAskedAccount.mockRejectedValueOnce(new Error('invented'));
    await expect(makeForgottenAccounts(scope)).rejects.toThrow(
        'Some asked accounts were not made.',
    );
    expect(giveAskedAccount).toHaveBeenCalledTimes(2);
});
