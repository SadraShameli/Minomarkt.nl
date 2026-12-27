import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COUPONS_MODULE } from '../../../../src/modules/coupons/index.ts';
import { PEOPLE_MODULE } from '../../../../src/modules/people/index.ts';
import { readOwnerFacts } from '../../../../src/workflows/settings/read/owner-facts.ts';

const calls = vi.hoisted(() => ({
    listCouponRules: vi.fn(),
    listOneTimeLinks: vi.fn(),
    listPromotions: vi.fn(),
    readKey: vi.fn(),
}));

vi.mock('../../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://example.test' }),
}));
vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readKey: calls.readKey,
}));

const services: Readonly<Record<string, unknown>> = {
    [COUPONS_MODULE]: calls,
    [Modules.PROMOTION]: calls,
    [PEOPLE_MODULE]: calls,
};
const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'test');
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
});

describe('what a settings page knows besides the settings', () => {
    it('is which kind of key Mollie has, never the key', async () => {
        calls.readKey.mockResolvedValue({ ok: true, value: 'live_invented' });
        const facts = await readOwnerFacts(scope, SettingGroup.Keys);
        expect(facts).toMatchObject({ mode: 'test', mollieKey: 'live' });
        expect(JSON.stringify(facts)).not.toContain('live_invented');
    });

    it('is the address for Brevo, on the page of the newsletter', async () => {
        calls.readKey.mockResolvedValue({ ok: true, value: 'invented' });
        const { brevoAddress } = await readOwnerFacts(
            scope,
            SettingGroup.Newsletter,
        );
        expect(brevoAddress).toBe(
            'https://example.test/wp-json/mino/v1/newsletter/brevo?token=invented',
        );
        calls.readKey.mockClear();
        const other = await readOwnerFacts(scope, SettingGroup.Hours);
        expect(other.brevoAddress).toBeNull();
        expect(calls.readKey).not.toHaveBeenCalled();
    });

    it('is the coupons that may be the welcome offer', async () => {
        calls.listCouponRules.mockResolvedValue([{ promotion_id: 'promo_1' }]);
        calls.listPromotions.mockResolvedValue([
            { code: 'VOORBEELD', id: 'promo_1' },
        ]);
        const { welcomeCoupons } = await readOwnerFacts(
            scope,
            SettingGroup.Welcome,
        );
        expect(welcomeCoupons).toEqual([{ code: 'VOORBEELD', id: 'promo_1' }]);
    });

    it('is every switch, except of messages that go with a button', async () => {
        calls.listOneTimeLinks.mockResolvedValue([]);
        const { alertSwitches, messageSwitches } = await readOwnerFacts(
            scope,
            SettingGroup.Messages,
        );
        const kinds = messageSwitches.map(({ kind }) => kind);
        expect(kinds).toContain('stock_alert_confirm');
        expect(kinds).not.toContain('stock_alert_back');
        expect(kinds).not.toContain('shop_withdrawal');
        expect(alertSwitches.map(({ kind }) => kind)).not.toContain(
            'withdrawal',
        );
    });

    it('is the mailbox that waits, until it is confirmed', async () => {
        const link = {
            expires_at: '2130-01-09T12:00:00.000Z',
            target: 'new@example.test',
            used_at: null,
        };
        calls.listOneTimeLinks.mockResolvedValue([link]);
        const read = async () =>
            (await readOwnerFacts(scope, SettingGroup.Messages)).waitingMailbox;
        expect(await read()).toBe('new@example.test');
        calls.listOneTimeLinks.mockResolvedValue([
            { ...link, used_at: '2030-01-09T12:00:00.000Z' },
        ]);
        expect(await read()).toBeNull();
    });
});
