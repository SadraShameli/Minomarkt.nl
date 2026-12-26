import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingKeys, Settings } from '@minomarkt/shared/settings/groups';
import {
    BotKey,
    botKeyName,
    type TelegramSettings,
} from '@minomarkt/shared/settings/telegram';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../../lib/problem.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { Fields } from '../../../modules/system/settings/change.ts';
import {
    contentOf,
    KeyFault,
    keyOf,
    SettingRow,
} from '../../../modules/system/settings/row.ts';

const NEWEST_FIRST = { time: 'DESC', id: 'DESC' } as const;

export const KeyState = {
    Set: 'set',
    Missing: KeyFault.Missing,
    Unreadable: KeyFault.Unreadable,
} as const;

export type KeyState = (typeof KeyState)[keyof typeof KeyState];

export interface OwnerSettings {
    readonly content: Settings;
    readonly keys: Readonly<Record<string, KeyState>>;
    readonly version: string | null;
}

export interface OwnerSettingVersion {
    readonly content: Fields;
    readonly id: string;
    readonly person: NamedPerson | null;
    readonly reason: string | null;
    readonly time: string;
}

function namesOfKeys(group: SettingGroup, content: Settings): string[] {
    if (group === SettingGroup.Telegram) {
        const { bots } = content as TelegramSettings;
        return bots.flatMap(({ id }) =>
            Object.values(BotKey).map((key) => botKeyName(id, key)),
        );
    }
    const schema = SettingKeys[group];
    return schema instanceof z.ZodObject ? Object.keys(schema.shape) : [];
}

function stateOfKey(row: SettingRow | null, name: string): KeyState {
    const answer = keyOf(row, name);
    return answer.ok ? KeyState.Set : answer.reason;
}

export async function readPeople(
    scope: MedusaContainer,
    ids: readonly (string | null)[],
): Promise<ReadonlyMap<string, NamedPerson>> {
    const wanted = [...new Set(ids.filter((id) => id !== null))];
    if (wanted.length === 0) {
        return new Map();
    }
    const staff: StaffService = scope.resolve(STAFF_MODULE);
    const members = await staff.listStaffMembers(
        { id: wanted },
        { select: ['id', 'name'], take: wanted.length },
    );
    return new Map(members.map(({ id, name }) => [id, { id, name }]));
}

export async function readSettingRow(
    scope: MedusaContainer,
    group: SettingGroup,
): Promise<SettingRow | null> {
    const system: SystemService = scope.resolve(SYSTEM_MODULE);
    const [row] = await system.listSettings({ group });
    return row === undefined ? null : SettingRow.parse(row);
}

export async function readOwnerSettings(
    scope: MedusaContainer,
    group: SettingGroup,
): Promise<OwnerSettings> {
    const system: SystemService = scope.resolve(SYSTEM_MODULE);
    const [newest] = await system.listSettingVersions(
        { group },
        { order: NEWEST_FIRST, take: 1 },
    );
    const row = await readSettingRow(scope, group);
    const content = contentOf(group, row);
    return {
        content,
        keys: Object.fromEntries(
            namesOfKeys(group, content).map((name) => [
                name,
                stateOfKey(row, name),
            ]),
        ),
        version: newest?.id ?? null,
    };
}

export async function readSettingVersions(
    scope: MedusaContainer,
    group: SettingGroup,
): Promise<OwnerSettingVersion[]> {
    const system: SystemService = scope.resolve(SYSTEM_MODULE);
    const versions = await system.listSettingVersions(
        { group },
        { order: NEWEST_FIRST, take: null },
    );
    const people = await readPeople(
        scope,
        versions.map(({ person }) => person),
    );
    return versions.map(({ content, id, person, reason, time }) => ({
        content: Fields.parse(content),
        id,
        person: person === null ? null : (people.get(person) ?? null),
        reason,
        time: new Date(time).toISOString(),
    }));
}

export async function readVersionContent(
    scope: MedusaContainer,
    group: SettingGroup,
    id: string,
): Promise<Fields> {
    const system: SystemService = scope.resolve(SYSTEM_MODULE);
    const [version] = await system.listSettingVersions({ group, id });
    return version === undefined
        ? throwProblem(ProblemCode.NotFound, {})
        : Fields.parse(version.content);
}
