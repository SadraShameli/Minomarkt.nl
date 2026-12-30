import { PayMethod } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { readAvailableMethods } from '~/modules/mollie/client';

const { list, readKey } = vi.hoisted(() => ({
    list: vi.fn(),
    readKey: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({ readKey }));
vi.mock('~/environment', () => ({ readEnvironment: () => ({}) }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('mollie-api-typescript', () => ({
    Client: class {
        readonly methods = { list };
    },
}));

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', 'live');
    readKey.mockResolvedValue({ ok: true, value: 'live_invented' });
    list.mockImplementation(
        async ({ includeWallets }: { includeWallets: string }) => ({
            embedded: {
                methods: [{ id: PayMethod.Ideal }, { id: includeWallets }],
            },
        }),
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('queries both wallets at each exact euro amount', async () => {
    const methods = await readAvailableMethods([500, 2500, 7500]);
    expect(list).toHaveBeenCalledTimes(6);
    for (const value of ['5.00', '25.00', '75.00']) {
        const wallets = [PayMethod.ApplePay, PayMethod.GooglePay];
        for (const includeWallets of wallets) {
            expect(list).toHaveBeenCalledWith({
                amount: { currency: 'EUR', value },
                includeWallets,
            });
        }
    }
    expect(methods?.get(2500)).toEqual(
        new Set([PayMethod.Ideal, PayMethod.ApplePay, PayMethod.GooglePay]),
    );
});

it('treats a partial outage or malformed answer as unknown', async () => {
    list.mockRejectedValueOnce(new Error('offline'));
    expect(await readAvailableMethods([500])).toBeNull();
    list.mockResolvedValueOnce({ embedded: {} });
    expect(await readAvailableMethods([500])).toBeNull();
});

it('never accepts a simulated profile as live evidence', async () => {
    readKey.mockResolvedValue({ ok: true, value: 'test_invented' });
    expect(await readAvailableMethods([500])).toBeNull();
    expect(list).not.toHaveBeenCalled();
});
