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
    readRows,
    SettingRow,
} from './row';

const KEEP_MS = 5000;

interface Kept {
    readonly row: SettingRow | null;
    readonly until: number;
}

interface Question {
    readonly groups: Set<SettingGroup>;
    readonly rows: Promise<ReadonlyMap<string, unknown>>;
}

const changes = new Map<SettingGroup, number>();
const kept = new Map<SettingGroup, Kept>();
let coming: Question | null = null;
let ownConnection: Connection | null = null;

function connectionOfNow(): Connection {
    if (container.hasRegistration(ContainerRegistrationKeys.PG_CONNECTION)) {
        return container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    }
    ownConnection ??= openConnection();
    return ownConnection;
}

function openQuestion(): Question {
    const groups = new Set<SettingGroup>();
    const rows = forNobody(async () => {
        await Promise.resolve();
        coming = null;
        return readRows(connectionOfNow(), [...groups]);
    });
    return { groups, rows };
}

async function readNow(group: SettingGroup): Promise<SettingRow | null> {
    const change = changes.get(group);
    coming ??= openQuestion();
    coming.groups.add(group);
    const found = (await coming.rows).get(group);
    const row = found === undefined ? null : SettingRow.parse(found);
    if (changes.get(group) === change) {
        kept.set(group, { row, until: Date.now() + KEEP_MS });
    }
    return row;
}

export async function readSettings<Group extends SettingGroup>(
    group: Group,
    { fresh = false }: { fresh?: boolean } = {},
): Promise<Settings<Group>> {
    const found = kept.get(group);
    if (!fresh && found !== undefined && found.until > Date.now()) {
        return contentOf(group, found.row);
    }
    return contentOf(group, await readNow(group));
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
    changes.set(group, (changes.get(group) ?? 0) + 1);
    kept.delete(group);
}
