import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, PromotionStatus } from '@medusajs/framework/utils';
import { momentOf } from '@minomarkt/shared/dates';
import { Settings } from '@minomarkt/shared/settings/groups';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { BookingState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COUPONS_MODULE } from '~/modules/coupons/index';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { KeyTexts } from '~/modules/system/settings/change';
import { encryptText } from '~/modules/system/settings/cipher';
import { checkSettings } from '~/workflows/settings/check-settings';

const calls = vi.hoisted(() => ({
    askAlgoliaSearchKey: vi.fn(),
    askAlgoliaWriteKey: vi.fn(),
    askBird: vi.fn(),
    askBrevoKey: vi.fn(),
    askBrevoList: vi.fn(),
    askLettermintKey: vi.fn(),
    askLettermintTeam: vi.fn(),
    askPostcode: vi.fn(),
    askTelegram: vi.fn(),
    listCouponRules: vi.fn(),
    listOrderRecords: vi.fn(),
    listPickupBookings: vi.fn(),
    listPickupDays: vi.fn(),
    listPromotions: vi.fn(),
    readSettingRow: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        SETTINGS_KEY: 'invented-settings-key-for-the-tests-only',
    }),
}));
vi.mock('~/workflows/settings/ask-service', () => ({
    ...calls,
    ServiceAnswer: {
        Good: 'good',
        Refused: 'refused',
        Unknown: 'unknown',
        NotAsked: 'not_asked',
    },
}));
vi.mock('~/workflows/settings/read/owner-settings', () => ({
    readSettingRow: calls.readSettingRow,
}));

const services: Readonly<Record<string, unknown>> = {
    [COUPONS_MODULE]: calls,
    [Modules.PROMOTION]: calls,
    [ORDERS_MODULE]: calls,
    [PICKUP_MODULE]: calls,
};
const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;

const DAY = '2030-01-09';

function store(content: object, keys: KeyTexts = {}) {
    calls.readSettingRow.mockResolvedValue({
        content,
        encrypted_keys: Object.fromEntries(
            Object.entries(keys).map(([name, value]) => [
                name,
                encryptText(value),
            ]),
        ),
    });
}

function check(group: SettingGroup, content: object, keys: KeyTexts = {}) {
    return checkSettings(scope, {
        content: { ...Settings[group].parse(content) },
        group,
        keys,
    });
}

function refusal(...fields: readonly string[]) {
    return {
        code: 'shop:details_missing',
        message: JSON.stringify({
            fields: fields.map((field) => ({ field, fault: 'invalid' })),
        }),
    };
}

function hours(closes: string) {
    return {
        groups: [
            {
                name: 'Afhalen',
                isPickup: true,
                days: [
                    { day: 'wednesday', closed: false, opens: '12:00', closes },
                ],
            },
        ],
    };
}

function booking(orderId: string, start: string, end: string) {
    return {
        day: DAY,
        ends_at: momentOf(DAY, end),
        hold_until: null,
        order_id: orderId,
        starts_at: momentOf(DAY, start),
        state: BookingState.Active,
    };
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'test');
    for (const [name, call] of Object.entries(calls)) {
        call.mockResolvedValue(name.startsWith('ask') ? 'good' : []);
    }
    calls.readSettingRow.mockResolvedValue(null);
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
});

describe('a save that changes nothing', () => {
    it('asks nothing', async () => {
        store({ enabled: true, promotionId: 'promo_gone' });
        const same = { enabled: true, promotionId: 'promo_gone' };
        expect(await check(SettingGroup.Welcome, same)).toEqual([]);
        expect(calls.listPromotions).not.toHaveBeenCalled();
    });
});

describe('new hours', () => {
    beforeEach(() => {
        store(hours('21:00'));
        calls.listPickupBookings.mockResolvedValue([
            booking('order_early', '13:00', '13:15'),
            booking('order_late', '20:00', '20:15'),
        ]);
        calls.listOrderRecords.mockResolvedValue([
            { order_id: 'order_late', visible_number: 102 },
        ]);
    });

    it('names the orders that fall outside', async () => {
        const [warning, ...others] = await check(
            SettingGroup.Hours,
            hours('19:00'),
        );
        expect(warning).toContain('#102');
        expect(others).toEqual([]);
        expect(calls.listOrderRecords.mock.calls[0]?.[0]).toEqual({
            order_id: ['order_late'],
        });
    });

    it('leaves a day with its own hours alone', async () => {
        calls.listPickupDays.mockResolvedValue([
            { day: DAY, closed: false, opens: '12:00', closes: '21:00' },
        ]);
        expect(await check(SettingGroup.Hours, hours('19:00'))).toEqual([]);
    });
});

describe('the welcome offer', () => {
    const offer = { enabled: true, promotionId: 'promo_1' };

    it('refuses a code that does not exist', async () => {
        await expect(check(SettingGroup.Welcome, offer)).rejects.toMatchObject(
            refusal('promotionId'),
        );
    });

    it('refuses a code that is off or not marked', async () => {
        calls.listPromotions.mockResolvedValue([
            { status: PromotionStatus.INACTIVE },
        ]);
        calls.listCouponRules.mockResolvedValue([{ id: 'rule_1' }]);
        await expect(check(SettingGroup.Welcome, offer)).rejects.toThrow();
        calls.listPromotions.mockResolvedValue([
            { status: PromotionStatus.ACTIVE },
        ]);
        expect(await check(SettingGroup.Welcome, offer)).toEqual([]);
        calls.listCouponRules.mockResolvedValue([]);
        await expect(check(SettingGroup.Welcome, offer)).rejects.toThrow();
    });

    it('can be switched off when its code is gone', async () => {
        store(offer);
        expect(
            await check(SettingGroup.Welcome, { ...offer, enabled: false }),
        ).toEqual([]);
    });
});

describe('keys', () => {
    it('refuses half of Postcode.eu, and takes the stored half', async () => {
        const typed = { postcodeKey: 'invented-key' };
        await expect(check(SettingGroup.Keys, {}, typed)).rejects.toMatchObject(
            { code: 'shop:details_missing' },
        );
        store({}, { postcodeSecret: 'invented-secret' });
        expect(await check(SettingGroup.Keys, {}, typed)).toEqual([]);
        expect(calls.askPostcode).toHaveBeenCalledExactlyOnceWith(
            'invented-key',
            'invented-secret',
        );
    });

    it('refuses a live key of Mollie in a test shop only', async () => {
        const typed = { mollieKey: 'live_invented' };
        await expect(check(SettingGroup.Keys, {}, typed)).rejects.toMatchObject(
            refusal('mollieKey'),
        );
        vi.stubEnv('SHOP_MODE', 'live');
        expect(await check(SettingGroup.Keys, {}, typed)).toEqual([]);
    });

    it('stops at a refused key, and warns without an answer', async () => {
        const bots = { bots: [{ id: 'main' }] };
        const typed = { 'main:token': 'invented-token' };
        calls.askTelegram.mockResolvedValue('refused');
        await expect(
            check(SettingGroup.Telegram, bots, typed),
        ).rejects.toMatchObject(refusal('main:token'));
        calls.askTelegram.mockResolvedValue('unknown');
        const warnings = await check(SettingGroup.Telegram, bots, typed);
        expect(warnings).toHaveLength(1);
        expect(warnings.join(',')).not.toContain('invented-token');
    });

    it('refuses a secret that the shop makes itself', async () => {
        await expect(
            check(
                SettingGroup.Newsletter,
                { enabled: false },
                { webhookSecret: 'invented' },
            ),
        ).rejects.toMatchObject(refusal('webhookSecret'));
    });

    it('needs key and list for the newsletter', async () => {
        const list = { brevoListId: '12' };
        await expect(
            check(SettingGroup.Newsletter, list),
        ).rejects.toMatchObject({ code: 'shop:details_missing' });
        store({}, { brevoKey: 'invented-key' });
        expect(await check(SettingGroup.Newsletter, list)).toEqual([]);
        expect(calls.askBrevoKey).not.toHaveBeenCalled();
        expect(calls.askBrevoList).toHaveBeenCalledWith('invented-key', '12');
    });

    it('asks both keys again for another application', async () => {
        store(
            { appId: 'OLD', searchKey: 'search' },
            { writeKey: 'invented-write-key' },
        );
        await check(SettingGroup.Search, { appId: 'NEW', searchKey: 'search' });
        expect(calls.askAlgoliaSearchKey).toHaveBeenCalledWith('NEW', 'search');
        expect(calls.askAlgoliaWriteKey).toHaveBeenCalledWith(
            'NEW',
            'invented-write-key',
        );
    });
});

describe("Google's menu", () => {
    const numbers = { accountId: '1', locationId: '2' };
    const permissions = { given: ['business_profile'] };

    it('takes the first keys before there is a permission', async () => {
        expect(
            await check(
                SettingGroup.Google,
                { clientId: 'client' },
                { clientSecret: 'invented' },
            ),
        ).toEqual([]);
    });

    it('goes on only with permission and both numbers', async () => {
        store({ menuEnabled: false });
        await expect(
            check(SettingGroup.Google, { menuEnabled: true }),
        ).rejects.toMatchObject({ code: 'shop:details_missing' });
        store(
            { menuEnabled: false, permissions },
            { clientSecret: 'invented', refreshToken: 'invented' },
        );
        expect(
            await check(SettingGroup.Google, {
                ...numbers,
                menuEnabled: true,
                permissions,
            }),
        ).toEqual([]);
    });

    it('warns that a new secret ends the connection', async () => {
        store({ ...numbers, permissions });
        expect(
            await check(
                SettingGroup.Google,
                { ...numbers, permissions },
                { clientSecret: 'invented' },
            ),
        ).toHaveLength(1);
    });
});

describe('messages', () => {
    it('warns when the order confirmation goes off', async () => {
        const [warning] = await check(SettingGroup.Messages, {
            kinds: { [MessageKind.OrderConfirmed]: false },
        });
        expect(warning).toContain('geen bevestiging');
    });

    it('keeps an address for alerts', async () => {
        store({ shopMailbox: 'old@example.test' });
        await expect(
            check(SettingGroup.Messages, { shopMailbox: '' }),
        ).rejects.toMatchObject({ code: 'shop:details_missing' });
    });
});

describe('error reports', () => {
    it('says which sentence of the privacy text must change', async () => {
        const [warning] = await check(SettingGroup.Errors, {
            sendPersonalData: true,
        });
        expect(warning).toContain('Privacybeleid');
        expect(warning).toContain('accountnummer en e-mailadres');
        expect(await check(SettingGroup.Errors, {})).toEqual([]);
    });
});

describe('ordering', () => {
    it('refuses a separate deposit, and warns for another VAT day', async () => {
        await expect(
            check(SettingGroup.Ordering, { depositMode: 'separate' }),
        ).rejects.toMatchObject(refusal('depositMode'));
        expect(
            await check(SettingGroup.Ordering, { vatDay: 'pickup_day' }),
        ).toHaveLength(1);
    });

    it('puts the button to withdraw on only when mail has an address', async () => {
        const wanted = { withdrawalEnabled: true };
        await expect(
            check(SettingGroup.Ordering, wanted),
        ).rejects.toMatchObject(refusal('withdrawalEnabled'));
        calls.readSettingRow.mockImplementation(
            async (_scope: unknown, group: SettingGroup) =>
                group === SettingGroup.Messages
                    ? {
                          content: { shopMailbox: 'winkel@example.test' },
                          encrypted_keys: null,
                      }
                    : null,
        );
        expect(await check(SettingGroup.Ordering, wanted)).toEqual([]);
    });
});
