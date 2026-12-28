import { ModulesSdkUtils } from '@medusajs/framework/utils';
import { Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readEnvironment } from '~/environment';

import { decryptText } from './cipher';

const LONGEST_WAIT_MS = 5000;
const IDLE_MS = 10_000;
const CONNECTIONS = 2;

export type KeyGroup =
    | typeof SettingGroup.Google
    | typeof SettingGroup.Keys
    | typeof SettingGroup.Newsletter
    | typeof SettingGroup.Search
    | typeof SettingGroup.Telegram;

export const KeyFault = {
    Missing: 'missing',
    Unreadable: 'unreadable',
} as const;

export type KeyFault = (typeof KeyFault)[keyof typeof KeyFault];

export type KeyAnswer =
    | { readonly ok: true; readonly value: string }
    | { readonly ok: false; readonly reason: KeyFault };

export const SettingRow = z.object({
    content: z.record(z.string(), z.unknown()),
    encrypted_keys: z.record(z.string(), z.string()).nullable(),
});

export type SettingRow = z.infer<typeof SettingRow>;

const NamedRows = z.array(z.looseObject({ group: z.string() }));

export type Connection = ReturnType<typeof ModulesSdkUtils.createPgConnection>;

export function openConnection(): Connection {
    return ModulesSdkUtils.createPgConnection({
        clientUrl: ModulesSdkUtils.stripSslMode(
            readEnvironment().MEDUSA_DATABASE_URL,
        ),
        pool: {
            acquireTimeoutMillis: LONGEST_WAIT_MS,
            idleTimeoutMillis: IDLE_MS,
            max: CONNECTIONS,
            min: 0,
        },
    });
}

export async function readRows(
    connection: Connection,
    groups: readonly SettingGroup[],
): Promise<ReadonlyMap<string, unknown>> {
    const rows: unknown = await connection('setting')
        .whereIn('group', groups)
        .whereNull('deleted_at')
        .select('group', 'content', 'encrypted_keys');
    return new Map(NamedRows.parse(rows).map((row) => [row.group, row]));
}

export function contentOf<Group extends SettingGroup>(
    group: Group,
    row: SettingRow | null,
): Settings<Group> {
    return Settings[group].parse(row?.content ?? {}) as Settings<Group>;
}

export function keyOf(row: SettingRow | null, name: string): KeyAnswer {
    const stored = row?.encrypted_keys?.[name];
    if (stored === undefined || stored === '') {
        return { ok: false, reason: KeyFault.Missing };
    }
    try {
        return { ok: true, value: decryptText(stored) };
    } catch {
        return { ok: false, reason: KeyFault.Unreadable };
    }
}
