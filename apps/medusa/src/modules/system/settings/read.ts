import { container } from '@medusajs/framework';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { forNobody } from '@minomarkt/observability/caller';
import type { SettingKey, Settings } from '@minomarkt/shared/settings/groups';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { serviceOf } from './key-service';
import { reportUnreadable } from './report-unreadable';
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
} from './row';

const KEEP_MS = 5000;

interface Kept {
    readonly row: SettingRow | null;
    readonly until: number;
}

const kept = new Map<SettingGroup, Kept>();
const running = new Map<SettingGroup, Promise<SettingRow | null>>();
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

function readTogether(group: SettingGroup): Promise<SettingRow | null> {
    const known = running.get(group);
    if (known !== undefined) {
        return known;
    }
    const reading = forNobody(() => readNow(group)).finally(() => {
        if (running.get(group) === reading) {
            running.delete(group);
        }
    });
    running.set(group, reading);
    return reading;
}

export async function readSettings<Group extends SettingGroup>(
    group: Group,
    { fresh = false }: { fresh?: boolean } = {},
): Promise<Settings<Group>> {
    const found = kept.get(group);
    if (!fresh && found !== undefined && found.until > Date.now()) {
        return contentOf(group, found.row);
    }
    const row = await (fresh ? readNow(group) : readTogether(group));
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
    running.delete(group);
}
