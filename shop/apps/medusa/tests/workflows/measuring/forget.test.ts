import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetMeasuring } from '../../../src/workflows/measuring/forget.ts';
import { NOT_CHOSEN, YES } from './pretend-order.ts';
import { pretendRecords, type Row } from './pretend-records.ts';

const { deleteUserToken, insightsClient, readKey, readSettings } = vi.hoisted(
    () => ({
        deleteUserToken: vi.fn(),
        insightsClient: vi.fn(),
        readKey: vi.fn(),
        readSettings: vi.fn(),
    }),
);

vi.mock('algoliasearch', () => ({ insightsClient }));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey,
    readSettings,
}));

function isOrder({ order_id: id }: Row, filters: Row): boolean {
    return (filters.order_id as string[]).includes(String(id));
}

function orders() {
    return pretendRecords(
        { one: YES, other: YES, plain: NOT_CHOSEN, two: YES },
        isOrder,
    );
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'live');
    deleteUserToken.mockReset().mockResolvedValue(undefined);
    insightsClient.mockReset().mockReturnValue({ deleteUserToken });
    readKey.mockResolvedValue({ ok: true, value: 'invented-key' });
    readSettings.mockResolvedValue({ appId: 'INVENTED' });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('forgetting what was measured of orders', () => {
    it('removes the values and each visitor token once', async () => {
        const { measured, scope } = orders();
        await expect(
            forgetMeasuring(scope, ['one', 'two', 'plain']),
        ).resolves.toEqual({ isForgotten: true, status: null });
        expect(measured()).toEqual(['other']);
        expect(deleteUserToken).toHaveBeenCalledExactlyOnceWith({
            userToken: YES.algoliaToken,
        });
    });

    it('asks Algolia nothing without a token', async () => {
        const { measured, scope } = orders();
        await forgetMeasuring(scope, ['plain']);
        expect(measured()).toEqual(['one', 'other', 'two']);
        expect(insightsClient).not.toHaveBeenCalled();
    });

    it('is content with a token that Algolia does not know', async () => {
        deleteUserToken.mockRejectedValue({ status: 404 });
        await expect(
            forgetMeasuring(orders().scope, ['one']),
        ).resolves.toEqual({ isForgotten: true, status: null });
    });

    it('keeps the token for another try when Algolia fails', async () => {
        deleteUserToken.mockRejectedValue({ status: 500 });
        const { measured, scope } = orders();
        await expect(forgetMeasuring(scope, ['one'])).resolves.toEqual({
            isForgotten: false,
            status: 500,
        });
        expect(measured()).toContain('one');
    });

    it('keeps the token as long as the key is missing', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'missing' });
        const { measured, scope } = orders();
        const answer = { isForgotten: false, status: null };
        await expect(forgetMeasuring(scope, ['one'])).resolves.toEqual(answer);
        await expect(forgetMeasuring(scope, ['one'])).resolves.toEqual(answer);
        expect(measured()).toContain('one');
    });

    it('asks nothing outside the live shop and says so', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        const { measured, scope } = orders();
        await expect(forgetMeasuring(scope, ['one'])).resolves.toEqual({
            isForgotten: false,
            status: null,
        });
        expect(measured()).not.toContain('one');
        expect(insightsClient).not.toHaveBeenCalled();
    });

    it('does nothing without orders', async () => {
        const { listOrderRecords, scope } = pretendRecords({}, isOrder);
        await expect(forgetMeasuring(scope, [])).resolves.toMatchObject({
            isForgotten: true,
        });
        expect(listOrderRecords).not.toHaveBeenCalled();
    });
});
