import type { SettingKey, Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import {
    contentOf,
    type KeyAnswer,
    type KeyGroup,
    keyOf,
    openConnection,
    readRow,
    type SettingRow,
} from './row.ts';

const NoTableYet = z.object({ code: z.literal('42P01') });

async function readOnce(group: SettingGroup): Promise<SettingRow | null> {
    const connection = openConnection();
    try {
        return await readRow(connection, group);
    } catch (error) {
        if (NoTableYet.safeParse(error).success) {
            return null;
        }
        throw error;
    } finally {
        await connection.destroy();
    }
}

export async function readSettingsAtStart<Group extends SettingGroup>(
    group: Group,
): Promise<Settings<Group>> {
    return contentOf(group, await readOnce(group));
}

export async function readKeyAtStart<Group extends KeyGroup>(
    group: Group,
    name: SettingKey<Group>,
): Promise<KeyAnswer> {
    return keyOf<Group>(await readOnce(group), name);
}
