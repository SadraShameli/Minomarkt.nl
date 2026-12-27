import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { SettingKeys, Settings } from '@minomarkt/shared/settings/groups';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COUPONS_MODULE } from '../../../../src/modules/coupons/index.ts';
import { readSiteSettings } from '../../../../src/workflows/settings/read/site-settings.ts';

const { readKey, readSearchList, saved } = vi.hoisted(() => ({
    readKey: vi.fn(),
    readSearchList: vi.fn(),
    saved: {} as Record<string, Record<string, unknown>>,
}));

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readKey,
    readSettings: async (group: SettingGroup) =>
        Settings[group].parse(saved[group] ?? {}),
}));

vi.mock('../../../../src/workflows/search/read-search-list.ts', () => ({
    readSearchList,
}));

const logger = { error: vi.fn() };
const promotion = {
    id: 'promo_1',
    code: 'WELKOM-TEST',
    status: 'active',
    application_method: { type: 'percentage', value: 12.5 },
    campaign: {
        starts_at: '2027-01-01T00:00:00.000Z',
        ends_at: '2027-01-31T23:00:00.000Z',
    },
};
const rule = { promotion_id: 'promo_1', minimum_cents: 1500 };

function makeScope({
    promotions = [promotion] as object[],
    rules = [rule] as object[],
} = {}): MedusaContainer {
    const services: Record<string, unknown> = {
        [Modules.PROMOTION]: { listPromotions: async () => promotions },
        [COUPONS_MODULE]: { listCouponRules: async () => rules },
        logger,
    };
    return {
        resolve: (name: string) => services[name],
    } as unknown as MedusaContainer;
}

function answerKeys(keys: Record<string, string>): void {
    readKey.mockImplementation(async (_group: string, name: string) => {
        const value = keys[name];
        return value === undefined
            ? { ok: false, reason: 'missing' }
            : { ok: true, value };
    });
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00.000Z') });
    vi.clearAllMocks();
    for (const group of Object.keys(saved)) {
        delete saved[group];
    }
    saved.welcome = { enabled: true, promotionId: 'promo_1' };
    answerKeys({});
    readSearchList.mockResolvedValue('test_site_v3');
});

afterEach(() => {
    vi.useRealTimers();
});

describe('what leaves through the address of the site', () => {
    it('gives exactly the fields of the contract', async () => {
        const settings = await readSiteSettings(makeScope());
        const fields = Object.fromEntries(
            Object.entries(settings).map(([group, content]) => [
                group,
                Object.keys(content).sort(),
            ]),
        );
        expect(fields).toEqual({
            company: [
                'address',
                'email',
                'kvk',
                'legalName',
                'logo',
                'phone',
                'socials',
                'vat',
            ],
            hours: ['groups'],
            restaurant: [
                'acceptsReservations',
                'alternateNames',
                'areaServed',
                'cuisines',
                'deliveryUrl',
                'paymentAccepted',
                'photo',
                'priceRange',
            ],
            pickup: [
                'daysAhead',
                'holdMinutes',
                'leadMinutes',
                'ordersPerSlot',
                'slotMinutes',
            ],
            points: [
                'earnRate',
                'enabled',
                'expiry',
                'expiryDays',
                'maximumKind',
                'maximumValue',
                'minimumPoints',
                'pointValueHundredths',
                'reverseOnCancel',
                'rounding',
            ],
            ordering: [
                'cartDays',
                'cartDaysAccount',
                'depositMode',
                'enabled',
                'maxItems',
                'maxPerDish',
                'maxWeightKg',
                'payMethods',
                'reopensAt',
                'showPickupNote',
                'showSavedAddresses',
                'waysToPay',
                'withdrawalEnabled',
            ],
            welcome: [
                'amountCents',
                'code',
                'enabled',
                'endsOn',
                'minimumCents',
                'percentHundredths',
            ],
            reviews: ['googleUrl'],
            newsletter: ['enabled'],
            messages: [
                'confirmsByMail',
                'confirmsBySms',
                'stockAlertConfirm',
            ],
            google: [
                'customerClientId',
                'measurementId',
                'merchantAccountId',
                'tagManagerId',
            ],
            search: ['appId', 'enabled', 'listName', 'searchKey'],
            errors: [
                'browserDsn',
                'browserTraces',
                'environment',
                'errorReplays',
                'sessionReplays',
            ],
            keys: [
                'googleMapsKey',
                'googleMapsPlaceId',
                'googleMapsPlaceName',
                'mollieProfileId',
                'mollieTestMode',
            ],
            services: ['addressSearch', 'sms'],
        });
    });

    it('says how long a cart is kept, for a guest and an account', async () => {
        saved.ordering = { cartDays: 3, cartDaysAccount: 9 };
        const { ordering } = await readSiteSettings(makeScope());
        expect(ordering).toMatchObject({ cartDays: 3, cartDaysAccount: 9 });
    });

    it('lets no closed key out, only the one of the map', async () => {
        const names = [
            ...Object.keys(SettingKeys.keys.shape),
            ...Object.keys(SettingKeys.google.shape),
            ...Object.keys(SettingKeys.newsletter.shape),
            ...Object.keys(SettingKeys.search.shape),
        ];
        answerKeys(
            Object.fromEntries(names.map((name) => [name, `closed-${name}`])),
        );
        const text = JSON.stringify(await readSiteSettings(makeScope()));
        expect(names.filter((name) => text.includes(`closed-${name}`))).toEqual(
            ['googleMapsKey'],
        );
    });

    it.each([
        ['test_invented', true],
        ['live_invented', false],
    ])('says of the key %s only whether it tests', async (key, isTest) => {
        answerKeys({ mollieKey: key });
        const settings = await readSiteSettings(makeScope());
        expect(settings.keys.mollieTestMode).toBe(isTest);
        expect(JSON.stringify(settings)).not.toContain(key);
    });

    it('says which parts have their key, and nothing more', async () => {
        const services = async () =>
            (await readSiteSettings(makeScope())).services;
        expect(await services()).toEqual({ addressSearch: false, sms: false });
        answerKeys({
            birdKey: 'closed-bird',
            postcodeKey: 'closed-one',
            postcodeSecret: 'closed-two',
        });
        expect(await services()).toEqual({ addressSearch: true, sms: false });
        saved.keys = { smsEnabled: true };
        expect(await services()).toEqual({ addressSearch: true, sms: true });
    });

    it('uses the address of the server when the browser has none', async () => {
        const serverDsn = 'https://errors.example.test/1';
        saved.errors = { serverDsn };
        const errors = async () =>
            (await readSiteSettings(makeScope())).errors.browserDsn;
        expect(await errors()).toBe(serverDsn);
        saved.errors = { enabled: false, serverDsn };
        expect(await errors()).toBe('');
    });
});

describe('the welcome offer', () => {
    async function offer(scope = makeScope()) {
        return (await readSiteSettings(scope)).welcome;
    }

    it('gives code, percentage, minimum and last day', async () => {
        expect(await offer()).toEqual({
            enabled: true,
            code: 'WELKOM-TEST',
            minimumCents: 1500,
            percentHundredths: 1250,
            amountCents: null,
            endsOn: '2027-01-31',
        });
    });

    it('gives an amount in cents and no end', async () => {
        const fixed = {
            ...promotion,
            application_method: { type: 'fixed', value: 2.5 },
            campaign: null,
        };
        expect(await offer(makeScope({ promotions: [fixed] }))).toMatchObject({
            percentHundredths: null,
            amountCents: 250,
            endsOn: null,
        });
    });

    it.each([
        ['without a coupon', { promotions: [] }],
        ['that is no welcome offer', { rules: [] }],
        [
            'that is switched off',
            { promotions: [{ ...promotion, status: 'inactive' }] },
        ],
        [
            'that has ended',
            {
                promotions: [
                    {
                        ...promotion,
                        campaign: { ends_at: '2027-01-09T12:00:00.000Z' },
                    },
                ],
            },
        ],
        [
            'that has not begun',
            {
                promotions: [
                    {
                        ...promotion,
                        campaign: { starts_at: '2027-01-10T00:00:00.000Z' },
                    },
                ],
            },
        ],
    ])('hides the code of an offer %s', async (_state, rows) => {
        expect(await offer(makeScope(rows))).toEqual({ enabled: false });
    });

    it('hides the code when the setting is off', async () => {
        saved.welcome = { enabled: false, promotionId: 'promo_1' };
        expect(await offer()).toEqual({ enabled: false });
    });
});

describe('the search list', () => {
    it('gives the name of the list in use', async () => {
        const { search } = await readSiteSettings(makeScope());
        expect(search.listName).toBe('test_site_v3');
    });

    it('asks for no name when search is off', async () => {
        saved.search = { enabled: false };
        const { search } = await readSiteSettings(makeScope());
        expect(search.listName).toBeNull();
        expect(readSearchList).not.toHaveBeenCalled();
    });

    it('keeps the other settings when search does not answer', async () => {
        readSearchList.mockRejectedValue(new Error('invented fault'));
        const { pickup, search } = await readSiteSettings(makeScope());
        expect(search.listName).toBeNull();
        expect(pickup.slotMinutes).toBe(15);
        expect(logger.error).toHaveBeenCalledOnce();
    });
});
