import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';

const StoredSetting = z.object({
    content: z.record(z.string(), z.unknown()),
    encrypted_keys: z.record(z.string(), z.string()).nullable(),
});
const Version = z.object({ id: z.string() });

export type StoredGroup = Awaited<ReturnType<typeof readStoredGroup>>;

export function readStoredGroup(group: SettingGroup) {
    return inDatabase(async (sql) => {
        const [setting] = await sql<
            unknown[]
        >`select "content", "encrypted_keys" from "setting" where "group" = ${group}`;
        const versions = await sql<
            unknown[]
        >`select "id" from "setting_version" where "group" = ${group}`;
        return {
            group,
            setting:
                setting === undefined ? null : StoredSetting.parse(setting),
            versions: z.array(Version).parse(versions),
        };
    });
}

export function putGroupBack({ group, setting, versions }: StoredGroup) {
    return inDatabase(async (sql) => {
        const known = versions.map(({ id }) => id).join(',');
        await sql`delete from "setting_version" where "group" = ${group} and "id" <> all(string_to_array(${known}, ','))`;
        if (setting === null) {
            await sql`delete from "setting" where "group" = ${group}`;
            return;
        }
        const content = JSON.stringify(setting.content);
        const keys =
            setting.encrypted_keys && JSON.stringify(setting.encrypted_keys);
        await sql`update "setting" set "content" = ${content}::text::jsonb, "encrypted_keys" = ${keys}::text::jsonb where "group" = ${group}`;
    });
}
