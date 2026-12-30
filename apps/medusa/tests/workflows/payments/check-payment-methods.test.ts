import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { PaymentAvailability } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import { ShopMode } from '@minomarkt/shared/mode';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readAvailableMethods } from '~/modules/mollie/client';
import { SYSTEM_MODULE } from '~/modules/system/index';
import {
    checkPaymentMethods,
} from '~/workflows/payments/check-payment-methods';

const { raise, settings } = vi.hoisted(() => ({
    raise: vi.fn(),
    settings: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/modules/system/settings/read', () => ({ readSettings: settings }));
vi.mock('~/modules/mollie/client', () => ({ readAvailableMethods: vi.fn() }));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: raise }),
}));

const listJobRuns = vi.fn();
const scope = createMedusaContainer();
scope.register(SYSTEM_MODULE, asValue({ listJobRuns }));
const methods = [PayMethod.GooglePay, PayMethod.Ideal, PayMethod.ApplePay];
const available = vi.mocked(readAvailableMethods);

function offerAll() {
    return new Map(
        [500, 2500, 7500].map((cents) => [cents, new Set(methods)] as const),
    );
}

async function turn() {
    const result = PaymentAvailability.parse(await checkPaymentMethods(scope));
    listJobRuns.mockResolvedValue([{ id: crypto.randomUUID(), result }]);
    return result;
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', ShopMode.Live);
    settings.mockResolvedValue({
        waysToPay: [WayToPay.Online],
        payMethods: methods,
    });
    listJobRuns.mockResolvedValue([]);
    available.mockResolvedValue(offerAll());
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('live method availability', () => {
    it.each([ShopMode.Test, ShopMode.Local])('skips %s', async (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        await turn();
        expect(available).not.toHaveBeenCalled();
    });

    it('does nothing for a cash-only shop', async () => {
        settings.mockResolvedValue({ waysToPay: [WayToPay.Cash] });
        await turn();
        expect(available).not.toHaveBeenCalled();
    });

    it('alerts on loss, outage and recovery without repeating', async () => {
        await turn();
        expect(available).toHaveBeenCalledWith([500, 2500, 7500]);
        expect(raise).not.toHaveBeenCalled();
        const reduced = offerAll();
        reduced.get(2500)?.delete(PayMethod.ApplePay);
        available.mockResolvedValue(reduced);
        const missing = [{ method: PayMethod.ApplePay, amountCents: 2500 }];
        expect(await turn()).toEqual({ missing, unknown: false });
        await turn();
        expect(raise).toHaveBeenCalledOnce();
        expect(raise).toHaveBeenCalledWith({
            input: expect.objectContaining({
                kind: AlertKind.PaymentAvailability,
                values: { missing, unknown: false },
            }),
        });
        available.mockResolvedValue(null);
        expect(await turn()).toEqual({ missing, unknown: true });
        available.mockResolvedValue(new Map());
        await turn();
        expect(raise).toHaveBeenCalledTimes(2);
        available.mockResolvedValue(offerAll());
        expect(await turn()).toEqual({ missing: [], unknown: false });
        await turn();
        expect(raise).toHaveBeenCalledTimes(3);
        expect(captureError).toHaveBeenCalledTimes(2);
    });

    it('does not claim recovery when staff remove a method', async () => {
        const reduced = offerAll();
        reduced.get(500)?.delete(PayMethod.GooglePay);
        available.mockResolvedValue(reduced);
        await turn();
        settings.mockResolvedValue({
            waysToPay: [WayToPay.Online],
            payMethods: [PayMethod.ApplePay, PayMethod.Ideal],
        });
        await turn();
        expect(raise).toHaveBeenCalledOnce();
    });

    it('reuses the warning key after a queue failure', async () => {
        available.mockResolvedValue(null);
        raise.mockRejectedValueOnce(new Error('queue offline'));
        await expect(turn()).rejects.toThrow('queue offline');
        await turn();
        expect(raise.mock.calls[0]).toEqual(raise.mock.calls[1]);
    });
});
