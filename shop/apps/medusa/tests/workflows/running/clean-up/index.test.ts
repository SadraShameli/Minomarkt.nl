import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanUp } from '../../../../src/workflows/running/clean-up/index.ts';

const { mocks, named } = vi.hoisted(() => {
    const held = {
        kind: vi.fn(),
        order: [] as string[],
        raise: vi.fn(),
    };
    return {
        mocks: held,
        named: (name: string) => async () => {
            held.order.push(name);
            return held.kind(name);
        },
    };
});

vi.mock('../../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlertAlone: () => ({ run: mocks.raise }),
}));
vi.mock('../../../../src/workflows/running/clean-up/addresses.ts', () => ({
    removeLooseAddresses: named('addresses'),
}));
vi.mock('../../../../src/workflows/running/clean-up/carts.ts', () => ({
    removeOldCarts: named('carts'),
}));
vi.mock('../../../../src/workflows/running/clean-up/elsewhere.ts', () => ({
    cleanUpSite: named('site'),
    clearPrintContent: named('prints'),
    forgetCards: named('telegram-cards'),
    forgetReceivers: named('receivers'),
    forgetTelegramMessages: named('telegram-messages'),
}));
vi.mock('../../../../src/workflows/running/clean-up/links.ts', () => ({
    removeConfirmations: named('confirmations'),
    removeOneTimeLinks: named('links'),
    removeTelegramSessions: named('telegram-sessions'),
    removeTelegramUpdates: named('telegram-updates'),
}));
vi.mock('../../../../src/workflows/running/clean-up/orders.ts', () => ({
    removeOldOrders: named('orders'),
}));
vi.mock('../../../../src/workflows/running/clean-up/people.ts', () => ({
    forgetPrivacyContacts: named('privacy-contacts'),
    forgetPrivacyFiles: named('privacy-files'),
    removeGuestsWithoutOrder: named('guests'),
    removeStockAlerts: named('stock-alerts'),
    removeUnconfirmedSignups: named('signups'),
}));
vi.mock('../../../../src/workflows/running/clean-up/requests.ts', () => ({
    closeUntouchedRequests: named('requests-closed'),
    removeClosedRequests: named('requests'),
}));
vi.mock('../../../../src/workflows/running/clean-up/technical.ts', () => ({
    forgetCopyErrors: named('copy-errors'),
    forgetMeasuring: named('measuring'),
    forgetOriginDetail: named('origins'),
    removeActionLog: named('action-log'),
    removeJobRuns: named('job-runs'),
    removeMollieMessages: named('mollie-messages'),
    removeReportFiles: named('report-files'),
    removeSearchWords: named('search-words'),
}));

const scope = {
    resolve: () => ({ error: vi.fn(), info: vi.fn() }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    mocks.order.length = 0;
    mocks.kind.mockResolvedValue(1);
});

describe('the one clean-up', () => {
    it('counts per kind and does each once, under its own name', async () => {
        const counts = await cleanUp(scope);
        expect(Object.keys(counts)).toEqual(mocks.order);
        expect(new Set(mocks.order).size).toBe(26);
        expect(mocks.raise).not.toHaveBeenCalled();
    });

    it('removes orders, then carts, then guests and addresses', async () => {
        await cleanUp(scope);
        expect(mocks.order.slice(0, 4)).toEqual([
            'orders',
            'carts',
            'guests',
            'addresses',
        ]);
    });

    it('goes on after a failure, gives the alert and fails', async () => {
        mocks.kind.mockImplementation(async (name: string) => {
            if (name === 'orders') {
                throw new Error('invented fault');
            }
            return 1;
        });
        mocks.raise.mockRejectedValue(new Error('no database'));
        await expect(cleanUp(scope)).rejects.toThrow('Not every kind');
        expect(mocks.order).toHaveLength(26);
        expect(mocks.raise).toHaveBeenCalledOnce();
        expect(mocks.raise.mock.calls[0]?.[0].input).toMatchObject({
            kind: 'job_failed',
            values: { job: 'clean-up', part: 'orders' },
        });
    });
});
