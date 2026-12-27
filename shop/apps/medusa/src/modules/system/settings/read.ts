import { container } from '@medusajs/framework';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { SettingKey, Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { serviceOf } from './key-service.ts';
import {
    type Connection,
    contentOf,
    type KeyAnswer,
    KeyFault,
    type KeyGroup,
    keyOf,
    openConnection,
    readRow,
    type SettingRow,
} from './row.ts';
import { reportUnreadable } from './report-unreadable.ts';

const KEEP_MS = 5000;

interface Kept {
    readonly row: SettingRow | null;
    readonly until: number;
}

const kept = new Map<SettingGroup, Kept>();
let ownConnection: Connection | null = null;

function connectionOfNow(): Connection {
    if (container.hasRegistration(ContainerRegistrationKeys.PG_CONNECTION)) {
        return container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    }
    ownConnection ??= openConnection();
    return ownConnection;
}

async function readNow(group: SettingGroup): Promise<SettingRow | null> {
    const row = await readRow(connectionOfNow(), group);
    kept.set(group, { row, until: Date.now() + KEEP_MS });
    return row;
}

export async function readSettings<Group extends SettingGroup>(
    group: Group,
    { fresh = false }: { fresh?: boolean } = {},
): Promise<Settings<Group>> {
    const found = kept.get(group);
    const row =
        !fresh && found !== undefined && found.until > Date.now()
            ? found.row
            : await readNow(group);
    return contentOf(group, row);
}

export async function readKey<Group extends KeyGroup>(
    group: Group,
    name: SettingKey<Group>,
): Promise<KeyAnswer> {
    const answer = keyOf(await readNow(group), name);
    if (!answer.ok && answer.reason === KeyFault.Unreadable) {
        await reportUnreadable(serviceOf(group, name));
    }
    return answer;
}

export function forgetSettings(group: SettingGroup): void {
    kept.delete(group);
}
