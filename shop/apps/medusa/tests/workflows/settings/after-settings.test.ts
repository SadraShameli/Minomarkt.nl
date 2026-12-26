import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { Settings } from '@minomarkt/shared/settings/groups';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    decryptText,
    encryptText,
} from '../../../src/modules/system/settings/cipher.ts';
import { afterSettings } from '../../../src/workflows/settings/after-settings.ts';

const calls = vi.hoisted(() => ({
    listStores: vi.fn(),
    raiseAlert: vi.fn(),
    readSettingRow: vi.fn(),
    saveSettings: vi.fn(),
    telegramSetup: vi.fn(),
    updateStockLocations: vi.fn(),
}));

vi.mock('@medusajs/medusa/core-flows', () => ({
    updateStockLocationsWorkflow: () => ({ run: calls.updateStockLocations }),
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SETTINGS_KEY: 'invented-settings-key-for-the-tests-only',
    }),
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const raise = sdk.createStep('raise-alert', async (alert: unknown) => {
        calls.raiseAlert(alert);
        return new sdk.StepResponse(null);
    });
    return {
        raiseAlert: (kind: string, subject: unknown, values: unknown) =>
            raise({ kind, subject, values }),
    };
});
vi.mock('../../../src/workflows/settings/read/owner-settings.ts', () => ({
    readSettingRow: calls.readSettingRow,
}));
vi.mock('../../../src/workflows/settings/save-settings.ts', () => ({
    saveSettings: () => ({ run: calls.saveSettings }),
}));
vi.mock('../../../src/telegram/setup.ts', () => ({
    SetupFault: { HeldBack: 'held_back', KeyRefused: 'key_refused' },
}));
vi.mock('../../../src/workflows/telegram/telegram-setup.ts', () => ({
    telegramSetup: () => ({ run: calls.telegramSetup }),
}));

const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};
const BOT = { bots: [{ id: 'main' }] };

function follow(
    group: SettingGroup,
    before: object,
    after: object,
    fields: readonly string[],
) {
    const scope = createMedusaContainer();
    scope.register(Modules.STORE, asValue(calls));
    return afterSettings(scope).run({
        input: {
            after: { ...Settings[group].parse(after) },
            before: { ...Settings[group].parse(before) },
            fields,
            group,
            person: owner,
            version: 'setver_2',
        },
    });
}

function storeKeys(keys: Readonly<Record<string, string>>) {
    calls.readSettingRow.mockResolvedValue({
        content: {},
        encrypted_keys: keys,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettingRow.mockResolvedValue(null);
    calls.telegramSetup.mockResolvedValue({ result: { bots: [] } });
});

describe('the secret of a webhook', () => {
    it('is made at the first save, closed and fit for an address', async () => {
        await follow(SettingGroup.Newsletter, {}, {}, ['brevoListId']);
        const [[{ input }]] = calls.saveSettings.mock.calls as [
            [{ input: { encryptedKeys: { webhookSecret: string } } }],
        ];
        const { webhookSecret } = input.encryptedKeys;
        expect(input).toMatchObject({ content: {}, version: 'setver_2' });
        expect(decryptText(webhookSecret)).toMatch(/^[\w-]{43}$/);
    });

    it('stays when there is one, also when it cannot be read', async () => {
        storeKeys({ webhookSecret: encryptText('invented') });
        await follow(SettingGroup.Newsletter, {}, {}, ['brevoListId']);
        storeKeys({ webhookSecret: 'unreadable' });
        await follow(SettingGroup.Newsletter, {}, {}, ['brevoListId']);
        expect(calls.saveSettings).not.toHaveBeenCalled();
    });
});

describe('a bot', () => {
    beforeEach(() => {
        storeKeys({ 'main:webhookSecret': encryptText('invented') });
    });

    it('is set up after a new key', async () => {
        await follow(SettingGroup.Telegram, BOT, BOT, ['main:token']);
        expect(calls.telegramSetup).toHaveBeenCalledExactlyOnceWith({
            input: { bot: 'main', person: owner },
        });
    });

    it('is set up after its secret is saved', async () => {
        storeKeys({});
        await follow(SettingGroup.Telegram, BOT, BOT, ['main:token']);
        const [saved] = calls.saveSettings.mock.invocationCallOrder;
        const [setUp] = calls.telegramSetup.mock.invocationCallOrder;
        expect(saved).toBeLessThan(setUp ?? 0);
    });

    it('says so when Telegram refuses, but not in a test shop', async () => {
        const answer = (fault: string) =>
            calls.telegramSetup.mockResolvedValue({
                result: { bots: [{ bot: 'main', chats: [], fault }] },
            });
        const setUp = () =>
            follow(SettingGroup.Telegram, BOT, BOT, ['main:token']);
        answer('key_refused');
        await expect(setUp()).rejects.toThrow('key_refused');
        answer('held_back');
        await setUp();
    });

    it('is left alone when it is off or its key stayed', async () => {
        const off = { bots: [{ id: 'main', enabled: false }] };
        await follow(SettingGroup.Telegram, BOT, off, ['main:token']);
        await follow(SettingGroup.Telegram, BOT, BOT, ['bots']);
        expect(calls.telegramSetup).not.toHaveBeenCalled();
    });
});

describe('a way of paying', () => {
    it('raises one alert per way that goes on', async () => {
        await follow(
            SettingGroup.Ordering,
            { waysToPay: ['online'], payMethods: ['ideal'] },
            {
                waysToPay: ['online', 'cash'],
                payMethods: ['ideal', 'bancontact'],
            },
            ['waysToPay', 'payMethods'],
        );
        expect(calls.raiseAlert.mock.calls).toEqual([
            [
                {
                    kind: 'payment_way_on',
                    subject: {
                        event: 'setver_2',
                        id: 'bancontact',
                        type: 'payment_way',
                    },
                    values: { way: 'bancontact' },
                },
            ],
            [
                {
                    kind: 'payment_way_on',
                    subject: {
                        event: 'setver_2',
                        id: 'cash',
                        type: 'payment_way',
                    },
                    values: { way: 'cash' },
                },
            ],
        ]);
    });

    it('raises nothing for a method while paying online is off', async () => {
        await follow(
            SettingGroup.Ordering,
            { waysToPay: ['cash'], payMethods: ['ideal'] },
            { waysToPay: ['cash'], payMethods: ['ideal', 'paypal'] },
            ['payMethods'],
        );
        expect(calls.raiseAlert).not.toHaveBeenCalled();
    });
});

describe('the address of the shop', () => {
    const address = {
        city: 'Voorbeeldstad',
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    };

    it('is written to the stock location', async () => {
        calls.listStores.mockResolvedValue([{ default_location_id: 'sloc_1' }]);
        await follow(SettingGroup.Company, {}, { address }, ['address']);
        expect(calls.updateStockLocations).toHaveBeenCalledExactlyOnceWith({
            input: {
                selector: { id: 'sloc_1' },
                update: {
                    address: {
                        address_1: 'Voorbeeldstraat 1',
                        city: 'Voorbeeldstad',
                        country_code: 'nl',
                        postal_code: '1234 AB',
                    },
                },
            },
        });
    });

    it('stays there when something else changed', async () => {
        await follow(SettingGroup.Company, {}, { phone: '' }, ['phone']);
        expect(calls.updateStockLocations).not.toHaveBeenCalled();
    });

    it('fails without a stock location', async () => {
        calls.listStores.mockResolvedValue([{ default_location_id: null }]);
        await expect(
            follow(SettingGroup.Company, {}, { address }, ['address']),
        ).rejects.toThrow('no stock location');
    });
});

it('starts nothing for a group without work after it', async () => {
    await follow(SettingGroup.Pickup, {}, { daysAhead: 5 }, ['daysAhead']);
    for (const call of [
        calls.raiseAlert,
        calls.saveSettings,
        calls.telegramSetup,
        calls.updateStockLocations,
    ]) {
        expect(call).not.toHaveBeenCalled();
    }
});
