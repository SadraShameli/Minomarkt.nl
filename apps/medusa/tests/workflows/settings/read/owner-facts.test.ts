import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COUPONS_MODULE } from '~/modules/coupons/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { readOwnerFacts } from '~/workflows/settings/read/owner-facts';

const calls = vi.hoisted(() => ({
    listCouponRules: vi.fn(),
    listOneTimeLinks: vi.fn(),
    listPromotions: vi.fn(),
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://example.test' }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey: calls.readKey,
    readSettings: calls.readSettings,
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
    calls.readKey.mockResolvedValue({ ok: false, reason: 'missing' });
    calls.readSettings.mockResolvedValue({ smsEnabled: true });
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
            'https://example.test/api/webhooks/brevo?token=invented',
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
        expect(kinds).toContain('staff_log');
        expect(kinds).not.toContain('stock_alert_back');
        expect(kinds).not.toContain('newsletter_confirm');
        const alerts = alertSwitches.map(({ kind }) => kind);
        expect(alerts).toContain('stock_out');
        for (const kind of ['order_new', 'order_cancelled', 'welcome_twice']) {
            expect(alerts).not.toContain(kind);
        }
    });

    it('names SMS only when there is a key', async () => {
        calls.listOneTimeLinks.mockResolvedValue([]);
        const named = async () => {
            const { alertSwitches, messageSwitches } = await readOwnerFacts(
                scope,
                SettingGroup.Messages,
            );
            return [...alertSwitches, ...messageSwitches]
                .map(({ kind }) => kind)
                .filter((kind) => kind.includes('sms'));
        };
        expect(await named()).toEqual([]);
        calls.readKey.mockResolvedValue({ ok: true, value: 'invented' });
        expect(await named()).toEqual(
            expect.arrayContaining(['order_ready_sms', 'sms_failed']),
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
