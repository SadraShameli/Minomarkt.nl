import { Modules } from '@medusajs/framework/utils';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptKeys } from '../../../apps/medusa/src/modules/system/settings/change.ts';
import {
    readKey,
    readSettings,
} from '../../../apps/medusa/src/modules/system/settings/read.ts';
import {
    readOwnerSettings,
    readSettingVersions,
} from '../../../apps/medusa/src/workflows/settings/read/owner-settings.ts';
import { restoreSettings } from '../../../apps/medusa/src/workflows/settings/restore-settings.ts';
import { saveSettings } from '../../../apps/medusa/src/workflows/settings/save-settings.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let system: SystemService;
let staff: StaffService;
let owner: StaffPerson;

beforeAll(async () => {
    shop = await startShop();
    system = shop.scope.resolve(SYSTEM_MODULE);
    staff = shop.scope.resolve(STAFF_MODULE);
    const member = await staff.createStaffMembers({
        email: 'owner@example.test',
        name: 'Invented Owner',
        role: Role.Owner,
    });
    owner = {
        id: member.id,
        userId: null,
        name: member.name,
        email: member.email,
        role: Role.Owner,
        telegramNumbers: [],
        secondStepDone: true,
    };
});

afterAll(async () => {
    await shop?.stop();
});

async function versionOf(group: SettingGroup): Promise<string | null> {
    return (await readOwnerSettings(shop.scope, group)).version;
}

async function save(
    group: SettingGroup,
    content: Record<string, unknown>,
    version: string | null,
    keys: Record<string, string> = {},
) {
    const { result } = await saveSettings(shop.scope).run({
        input: {
            channel: Channel.Dashboard,
            content,
            encryptedKeys: encryptKeys(keys),
            group,
            isWhole: false,
            person: owner,
            version,
        },
    });
    return result;
}

describe('saving a group', () => {
    it('lets one of two owners win, also at the first save', async () => {
        for (const daysAhead of [3, 5]) {
            const version = await versionOf(SettingGroup.Pickup);
            const results = await Promise.allSettled([
                save(SettingGroup.Pickup, { daysAhead }, version),
                save(
                    SettingGroup.Pickup,
                    { daysAhead: daysAhead + 1 },
                    version,
                ),
            ]);
            const refused = results.flatMap((result) =>
                result.status === 'rejected' ? [result.reason] : [],
            );
            expect(refused).toHaveLength(1);
            expect(readProblem(refused[0])).toMatchObject({
                code: 'changed_meanwhile',
                values: { person: owner.name },
            });
        }
        expect(
            await readSettingVersions(shop.scope, SettingGroup.Pickup),
        ).toHaveLength(2);
    });

    it('tells the group and the changed fields, never a value', async () => {
        const emit = vi.spyOn(shop.scope.resolve(Modules.EVENT_BUS), 'emit');
        await save(
            SettingGroup.Search,
            { appId: 'INVENTED', enabled: true },
            null,
            { writeKey: 'invented-write-key' },
        );
        const events = emit.mock.calls
            .flatMap(([messages]) => messages)
            .filter(({ name }) => name === 'shop.settings.changed');
        emit.mockRestore();
        expect(events).toHaveLength(1);
        expect(events[0]?.data).toEqual({
            group: 'search',
            fields: ['appId', 'writeKey'],
        });
    });

    it('keeps a key whose field stays empty, also at a restore', async () => {
        const [first] = await readSettingVersions(
            shop.scope,
            SettingGroup.Search,
        );
        const second = await save(
            SettingGroup.Search,
            { appId: 'OTHER' },
            first?.id ?? null,
        );
        await restoreSettings(shop.scope).run({
            input: {
                channel: Channel.Dashboard,
                earlierVersion: first?.id ?? '',
                group: SettingGroup.Search,
                person: owner,
                version: second.version,
            },
        });
        expect(await readSettings(SettingGroup.Search)).toMatchObject({
            appId: 'INVENTED',
        });
        expect(await readKey(SettingGroup.Search, 'writeKey')).toEqual({
            ok: true,
            value: 'invented-write-key',
        });
        const versions = await readSettingVersions(
            shop.scope,
            SettingGroup.Search,
        );
        expect(versions).toHaveLength(3);
        expect(versions[0]?.person?.name).toBe(owner.name);
        expect(JSON.stringify(versions)).not.toContain('writeKey');
    });

    it('takes a removed line out of a list and an object', async () => {
        const line = { name: 'Invented', url: 'https://example.test/' };
        const address = {
            street: 'Voorbeeldstraat 1',
            city: 'Voorbeeldstad',
        };
        const first = await save(
            SettingGroup.Company,
            {
                address: { ...address, latitude: 52.1 },
                socials: [{ ...line, icon: null }],
            },
            null,
        );
        await save(
            SettingGroup.Company,
            { address, socials: [] },
            first.version,
        );
        expect(await readSettings(SettingGroup.Company)).toMatchObject({
            address: { latitude: null, street: address.street },
            socials: [],
        });
    });

    it('writes the key of a bot in the log, without its value', async () => {
        const { version } = await save(
            SettingGroup.Telegram,
            { bots: [{ id: 'kitchen-1' }] },
            null,
            { 'kitchen-1:token': 'invented-token' },
        );
        const [line] = await staff.listActionLogs({ subject: 'telegram' });
        expect(line).toMatchObject({
            action: 'settings.change',
            details: {
                fields: ['bots', 'token'],
                group: 'telegram',
                versionId: version,
            },
            person: owner.id,
            result: 'done',
        });
    });

    it('changes nothing for an equal save', async () => {
        const version = await versionOf(SettingGroup.Company);
        expect(
            await save(SettingGroup.Company, { socials: [] }, version),
        ).toEqual({ outcome: 'unchanged', version });
    });

    it('keeps the typed reason with the version', async () => {
        await system.changeSetting({
            change: (stored) => ({ ...stored, enabled: false }),
            group: SettingGroup.Ordering,
            person: owner.id,
            reason: 'Invented reason',
        });
        const [newest] = await readSettingVersions(
            shop.scope,
            SettingGroup.Ordering,
        );
        expect(newest?.reason).toBe('Invented reason');
    });

    it('cannot open ordering', async () => {
        await system.changeSetting({
            change: (stored) => ({ ...stored, enabled: false }),
            group: SettingGroup.Ordering,
            person: owner.id,
        });
        await save(
            SettingGroup.Ordering,
            { enabled: true, maxItems: 40 },
            await versionOf(SettingGroup.Ordering),
        );
        expect(
            await readSettings(SettingGroup.Ordering, { fresh: true }),
        ).toMatchObject({ enabled: false, maxItems: 40 });
    });
});

describe('undoing', () => {
    it('takes the group and its version back', async () => {
        const result = await system.changeSetting({
            change: () => ({ pauseDays: 60 }),
            group: SettingGroup.Reviews,
            person: owner.id,
        });
        if (result.outcome !== 'saved') {
            throw new Error('The change was not saved.');
        }
        await system.undoSettingChange(SettingGroup.Reviews, result);
        expect(await versionOf(SettingGroup.Reviews)).toBeNull();
        expect(
            await readSettings(SettingGroup.Reviews, { fresh: true }),
        ).toMatchObject({ pauseDays: 30 });
    });

    it('leaves a newer save of another owner alone', async () => {
        const change = (pauseDays: number) =>
            system.changeSetting({
                change: () => ({ pauseDays }),
                group: SettingGroup.Reviews,
                person: owner.id,
            });
        const first = await change(45);
        await change(50);
        if (first.outcome !== 'saved') {
            throw new Error('The change was not saved.');
        }
        await system.undoSettingChange(SettingGroup.Reviews, first);
        expect(
            await readSettings(SettingGroup.Reviews, { fresh: true }),
        ).toMatchObject({ pauseDays: 50 });
    });
});
