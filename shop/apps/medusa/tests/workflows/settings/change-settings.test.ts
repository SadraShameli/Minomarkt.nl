import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import {
    SaveSettingsBody,
    startRestoring,
    startSaving,
} from '../../../src/workflows/settings/change-settings.ts';

const calls = vi.hoisted(() => ({
    afterSettings: vi.fn(),
    askConfirmation: vi.fn(),
    changeMailbox: vi.fn(),
    checkSettings: vi.fn(),
    readSettingRow: vi.fn(),
    readVersionContent: vi.fn(),
    restoreSettings: vi.fn(),
    saveSettings: vi.fn(),
    useConfirmation: vi.fn(),
    writeLog: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SETTINGS_KEY: 'invented-settings-key-for-the-tests-only',
    }),
}));
vi.mock('../../../src/modules/staff/access/confirm.ts', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('../../../src/modules/staff/access/log.ts', () => ({
    actorOf: ({ id }: StaffPerson) => ({ staffId: id }),
    writeLog: calls.writeLog,
    writeRefused: calls.writeRefused,
}));
vi.mock('../../../src/workflows/shop-mailbox/change-mailbox.ts', () => ({
    changeMailbox: () => ({ run: calls.changeMailbox }),
}));
vi.mock('../../../src/workflows/settings/after-settings.ts', () => ({
    afterSettings: () => ({ run: calls.afterSettings }),
}));
vi.mock('../../../src/workflows/settings/check-settings.ts', () => ({
    checkSettings: calls.checkSettings,
}));
vi.mock('../../../src/workflows/settings/read/owner-settings.ts', () => ({
    readSettingRow: calls.readSettingRow,
    readVersionContent: calls.readVersionContent,
}));
vi.mock('../../../src/workflows/settings/save-settings.ts', () => ({
    saveSettings: () => ({ run: calls.saveSettings }),
}));
vi.mock('../../../src/workflows/settings/restore-settings.ts', () => ({
    restoreSettings: () => ({ run: calls.restoreSettings }),
}));

const logger = { error: vi.fn() };
const scope = { resolve: () => logger } as unknown as MedusaContainer;
const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};
const saved = {
    outcome: 'saved',
    after: { daysAhead: 5 },
    before: { daysAhead: 7 },
    fields: ['daysAhead'],
    version: 'setver_2',
};

function savePickup(content = { daysAhead: 5 }) {
    return startSaving(scope, owner, SettingGroup.Pickup, {
        content,
        keys: {},
        version: 'setver_1',
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.checkSettings.mockResolvedValue([]);
    calls.readSettingRow.mockResolvedValue(null);
    calls.saveSettings.mockResolvedValue({ result: saved });
    calls.restoreSettings.mockResolvedValue({ result: saved });
});

describe('saving', () => {
    it('saves, and starts what follows after it', async () => {
        expect(await savePickup()).toEqual({
            isFollowedUp: true,
            version: 'setver_2',
        });
        const [first] = calls.saveSettings.mock.invocationCallOrder;
        const [second] = calls.afterSettings.mock.invocationCallOrder;
        expect(first).toBeLessThan(second ?? 0);
        expect(calls.afterSettings).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                group: 'pickup',
                fields: ['daysAhead'],
                version: 'setver_2',
            }),
        });
    });

    it('starts nothing when nothing changed', async () => {
        calls.saveSettings.mockResolvedValue({
            result: { outcome: 'unchanged', version: 'setver_1' },
        });
        await savePickup();
        expect(calls.afterSettings).not.toHaveBeenCalled();
    });

    it('stays saved when the work after it fails, and says so', async () => {
        calls.afterSettings.mockRejectedValue(new Error('invented fault'));
        expect(await savePickup()).toEqual({
            isFollowedUp: false,
            version: 'setver_2',
        });
        expect(logger.error).toHaveBeenCalledOnce();
    });

    it('gives the workflow no readable key', async () => {
        await startSaving(scope, owner, SettingGroup.Search, {
            content: {},
            keys: { writeKey: 'invented-write-key' },
            version: null,
        });
        const [[start]] = calls.saveSettings.mock.calls as [
            [{ input: { encryptedKeys: Record<string, string> } }],
        ];
        expect(Object.keys(start.input.encryptedKeys)).toEqual(['writeKey']);
        expect(JSON.stringify(start)).not.toContain('invented-write-key');
    });

    it('stops at a wrong value before anything is asked', async () => {
        await expect(savePickup({ daysAhead: 99 })).rejects.toMatchObject({
            code: 'shop:details_missing',
        });
        expect(calls.checkSettings).not.toHaveBeenCalled();
        expect(calls.saveSettings).not.toHaveBeenCalled();
    });

    it('writes a refusal in the log with its reason', async () => {
        calls.saveSettings.mockImplementation(async () =>
            throwProblem(ProblemCode.ChangedMeanwhile, {
                state: null,
                person: null,
                at: null,
                start: null,
            }),
        );
        await expect(savePickup()).rejects.toThrow();
        expect(calls.writeRefused).toHaveBeenCalledExactlyOnceWith(
            scope,
            { staffId: owner.id },
            expect.objectContaining({
                details: { problem: 'changed_meanwhile' },
                subject: 'pickup',
            }),
        );
        expect(calls.writeLog).not.toHaveBeenCalled();
    });

    it('writes a fault in the log as failed', async () => {
        calls.saveSettings.mockRejectedValue(new Error('invented fault'));
        await expect(savePickup()).rejects.toThrow('invented fault');
        expect(calls.writeLog).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({ result: 'failed', subject: 'pickup' }),
        );
        expect(calls.writeRefused).not.toHaveBeenCalled();
    });

    it('sends a new mailbox to its own confirmation', async () => {
        calls.readSettingRow.mockResolvedValue({
            content: { shopMailbox: 'old@example.test' },
            encrypted_keys: null,
        });
        const save = (shopMailbox: string) =>
            startSaving(scope, owner, SettingGroup.Messages, {
                content: { shopMailbox },
                keys: {},
                version: 'setver_1',
            });
        await save('old@example.test');
        expect(calls.changeMailbox).not.toHaveBeenCalled();
        await save('new@example.test');
        expect(calls.changeMailbox).toHaveBeenCalledExactlyOnceWith({
            input: { address: 'new@example.test', person: owner },
        });
    });
});

describe('a warning', () => {
    it('asks first, and saves what was asked', async () => {
        calls.checkSettings.mockResolvedValue(['Invented warning']);
        calls.askConfirmation.mockRejectedValue(new Error('asks'));
        await expect(savePickup()).rejects.toThrow('asks');
        expect(calls.saveSettings).not.toHaveBeenCalled();
        const change = calls.askConfirmation.mock.calls[0]?.[3];
        calls.useConfirmation.mockResolvedValue(change);
        const confirm = (group: SettingGroup) =>
            startSaving(scope, owner, group, { confirmation: 'code' });
        await expect(confirm(SettingGroup.Points)).rejects.toMatchObject({
            code: 'shop:not_found',
        });
        await confirm(SettingGroup.Pickup);
        expect(calls.saveSettings).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                content: { daysAhead: 5 },
                version: 'setver_1',
            }),
        });
    });

    it('takes no change next to the code', () => {
        expect(
            SaveSettingsBody.safeParse({
                confirmation: 'code',
                content: {},
                version: null,
            }).success,
        ).toBe(false);
    });
});

describe('putting an earlier version back', () => {
    it('checks the old content and starts its own workflow', async () => {
        calls.readVersionContent.mockResolvedValue({ daysAhead: 3 });
        await startRestoring(scope, owner, SettingGroup.Pickup, 'setver_0', {
            version: 'setver_1',
        });
        expect(calls.checkSettings).toHaveBeenCalledWith(
            scope,
            expect.objectContaining({
                content: expect.objectContaining({ daysAhead: 3 }),
                keys: {},
            }),
        );
        expect(calls.restoreSettings).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                earlierVersion: 'setver_0',
                version: 'setver_1',
            }),
        });
        expect(calls.saveSettings).not.toHaveBeenCalled();
    });
});
