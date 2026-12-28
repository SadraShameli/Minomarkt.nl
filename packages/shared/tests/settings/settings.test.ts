import { SettingKeys, Settings } from '@minomarkt/shared/settings/groups';
import {
    BotKey,
    botKeyName,
    botsOn,
    TelegramSettings,
} from '@minomarkt/shared/settings/telegram';
import {
    CompanyForSite,
    HoursForSite,
    PickupForSite,
    PointsForSite,
    RestaurantForSite,
} from '@minomarkt/shared/shapes/site-settings';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

const groups = Object.values(SettingGroup);

describe('start values', () => {
    it.each(groups)('%s works without anything saved', (group) => {
        const start = Settings[group].parse({});
        expect(Settings[group].safeParse(start).error?.issues ?? []).toEqual(
            group === SettingGroup.Company
                ? [
                      expect.objectContaining({ path: ['address', 'street'] }),
                      expect.objectContaining({ path: ['address', 'city'] }),
                  ]
                : [],
        );
    });

    it('starts ordering as the live shop', () => {
        expect(Settings.ordering.parse({})).toEqual({
            enabled: true,
            reopensAt: null,
            waysToPay: ['online', 'cash'],
            payMethods: ['ideal', 'creditcard'],
            maxItems: 100,
            maxPerDish: 20,
            maxWeightKg: 50,
            depositMode: 'off',
            vatDay: 'order_day',
            lowStockAt: 2,
            cartDays: 2,
            cartDaysAccount: 7,
            showPickupNote: false,
            showSavedAddresses: true,
        });
    });

    it('starts pickup as the live shop', () => {
        expect(Settings.pickup.parse({})).toEqual({
            slotMinutes: 15,
            ordersPerSlot: 5,
            leadMinutes: 30,
            holdMinutes: 15,
            daysAhead: 7,
        });
    });

    it('starts points as the live shop, five cents in hundredths', () => {
        expect(Settings.points.parse({})).toEqual({
            enabled: true,
            earnRate: 1,
            rounding: 'floor',
            pointValueHundredths: 500,
            minimumPoints: 50,
            maximumKind: 'none',
            maximumValue: 0,
            expiry: 'never',
            expiryDays: 365,
            reverseOnCancel: true,
        });
    });

    it('opens pickup and shop at the hours of the live shop', () => {
        const [pickup, shop] = Settings.hours.parse({}).groups;
        expect(pickup?.isPickup).toBe(true);
        expect(pickup?.days).toHaveLength(7);
        for (const day of pickup?.days ?? []) {
            expect(day).toMatchObject({ opens: '12:00', closes: '21:00' });
        }
        expect(shop?.isPickup).toBe(false);
        expect(shop?.days).toHaveLength(7);
        for (const day of shop?.days ?? []) {
            expect(day).toMatchObject({
                opens: day.day === 'sunday' ? '10:00' : '09:00',
                closes: '19:00',
            });
        }
    });

    it('has a switch for every message and every alert', () => {
        const { kinds, chatAlerts } = Settings.messages.parse({});
        expect(Object.keys(kinds).toSorted()).toEqual(
            Object.values(MessageKind).toSorted(),
        );
        expect(Object.keys(chatAlerts).toSorted()).toEqual(
            Object.values(AlertKind).toSorted(),
        );
    });

    it('keeps the other switches when one is saved', () => {
        const { kinds } = Settings.messages.parse({
            kinds: { order_ready: false },
        });
        expect(kinds.order_ready).toBe(false);
        expect(kinds.order_confirmed).toBe(true);
        expect(kinds.receipt).toBe(false);
    });

    it('has no phone, address or number of the shop', () => {
        expect(Settings.company.parse({})).toEqual({
            legalName: '',
            logo: null,
            phone: '',
            email: '',
            kvk: '',
            vat: '',
            address: {
                street: '',
                postcode: '',
                city: '',
                locality: '',
                latitude: null,
                longitude: null,
            },
            socials: [],
        });
    });

    it.each([
        ['company', CompanyForSite],
        ['hours', HoursForSite],
        ['restaurant', RestaurantForSite],
        ['pickup', PickupForSite],
        ['points', PointsForSite],
    ] as const)('gives the site the whole group %s', (group, forSite) => {
        const start = Settings[group].parse({});
        expect(forSite.parse(start)).toEqual(start);
    });
});

describe('refused settings', () => {
    const hours = { closed: false, opens: '12:00', closes: '21:00' };
    const pickup = { name: 'Afhalen', isPickup: true, days: [] };
    const monday = { ...hours, day: 'monday' };

    it.each([
        ['ordering', { waysToPay: [] }],
        ['ordering', { waysToPay: ['online'], payMethods: [] }],
        ['ordering', { maxItems: 10, maxPerDish: 11 }],
        ['ordering', { cartDays: 8 }],
        ['pickup', { slotMinutes: 12 }],
        ['pickup', { holdMinutes: 4 }],
        ['pickup', { holdMinutes: 1441 }],
        ['pickup', { daysAhead: 31 }],
        ['points', { earnRate: 1.05 }],
        ['points', { pointValueHundredths: 5 }],
        ['points', { maximumKind: 'percent', maximumValue: 101 }],
        ['points', { maximumKind: 'fixed', maximumValue: 2.5 }],
        ['hours', { groups: [] }],
        ['hours', { groups: [pickup, pickup] }],
        ['hours', { groups: [{ ...pickup, days: [monday, monday] }] }],
        [
            'hours',
            { groups: [{ ...pickup, days: [{ ...monday, closes: '11:00' }] }] },
        ],
        [
            'hours',
            { groups: [{ ...pickup, days: [{ ...monday, opens: null }] }] },
        ],
        ['company', { phone: '+32470123456' }],
        ['company', { kvk: '1234567' }],
        ['company', { vat: 'NL123' }],
        ['restaurant', { deliveryUrl: 'http://example.test' }],
        ['restaurant', { cuisines: ['Turks', 'turks'] }],
        ['reviews', { delayHours: 168 }],
        ['welcome', { enabled: true }],
        ['printing', { automaticRelease: true }],
        ['keys', { birdSender: '12345' }],
        ['google', { accountId: 'accounts/1' }],
        ['telegram', { bots: [{ id: 'a' }, { id: 'a' }] }],
    ] as const)('%s refuses %j', (group, content) => {
        expect(Settings[group].safeParse(content).success).toBe(false);
    });

    it('lets a closed day go without hours', () => {
        const closed = {
            day: 'monday',
            closed: true,
            opens: null,
            closes: null,
        };
        const groups = [{ ...pickup, days: [closed] }];
        expect(Settings.hours.safeParse({ groups }).success).toBe(true);
    });
});

describe('the phone number of the shop', () => {
    it.each(['020 000 0091', '020-0000091', '+31 20 000 0091', '0200000091'])(
        'is kept without spaces: %s',
        (phone) => {
            const company = Settings[SettingGroup.Company];
            expect(company.parse({ phone })).toMatchObject({
                phone: '0200000091',
            });
        },
    );
});

describe('the bots that are on', () => {
    it('leave out a bot that is off or of another service', () => {
        const [on, off] = TelegramSettings.parse({
            bots: [{ id: 'on' }, { enabled: false, id: 'off' }],
        }).bots;
        const other = { enabled: true, id: 'x', type: 'other' };
        expect(
            botsOn({
                bots: [on, off, other].filter((bot) => bot !== undefined),
            }).map(({ id }) => id),
        ).toEqual(['on']);
    });
});

describe('keys', () => {
    it.each(groups)('%s has no key among its open fields', (group) => {
        const keys = SettingKeys[group];
        const closed = 'shape' in keys ? Object.keys(keys.shape) : [];
        const open = Object.keys(Settings[group].shape);
        expect(open.filter((name) => closed.includes(name))).toEqual([]);
    });

    it('names the keys of each bot', () => {
        const name = botKeyName('main', BotKey.Token);
        expect(name).toBe('main:token');
        expect(SettingKeys.telegram.safeParse({ [name]: 'x' }).success).toBe(
            true,
        );
        expect(
            SettingKeys.telegram.safeParse({ 'main:other': 'x' }).success,
        ).toBe(false);
    });

    it('sends no SMS until the owner asks for it', () => {
        expect(Settings.keys.parse({}).smsEnabled).toBe(false);
    });

    it('knows the form of the keys of Mollie and Bird', () => {
        const { mollieKey, birdKey } = SettingKeys.keys.shape;
        expect(mollieKey.safeParse('test_invented').success).toBe(true);
        expect(mollieKey.safeParse('invented').success).toBe(false);
        expect(birdKey.safeParse('bk_eu1_invented').success).toBe(true);
        expect(birdKey.safeParse('invented').success).toBe(false);
    });
});
