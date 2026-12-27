import type { MedusaContainer } from '@medusajs/framework/types';
import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';

import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { isMessageOn } from './message-switches.ts';

const MOVED_WITHIN_MINUTES = 1;
const NEWEST_FIRST = { time: 'DESC', id: 'DESC' } as const;

export function isFromThisShop(madeAt: Date, happenedAt: Date | null): boolean {
    return (
        happenedAt !== null &&
        happenedAt >= subMinutes(madeAt, MOVED_WITHIN_MINUTES)
    );
}

function wasOn(content: unknown, kind: MessageKind): boolean {
    return isMessageOn(MessagesSettings.parse(content), kind);
}

async function readSwitchedOnAt(
    scope: MedusaContainer,
    since: Date,
    kind: MessageKind,
): Promise<Date> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const group = SettingGroup.Messages;
    const [later, [before]] = await Promise.all([
        system.listSettingVersions(
            { group, time: { $gt: since } },
            { order: NEWEST_FIRST, take: null },
        ),
        system.listSettingVersions(
            { group, time: { $lte: since } },
            { order: NEWEST_FIRST, take: 1 },
        ),
    ]);
    const firstOff = later.findIndex(({ content }) => !wasOn(content, kind));
    if (firstOff !== -1) {
        return later[firstOff - 1]?.time ?? new Date();
    }
    return wasOn(before?.content ?? {}, kind)
        ? since
        : (later.at(-1)?.time ?? since);
}

export async function readMailStart(
    scope: MedusaContainer,
    since: Date,
    kind: MessageKind,
): Promise<Date | null> {
    return isMessageOn(await readSettings(SettingGroup.Messages), kind)
        ? readSwitchedOnAt(scope, since, kind)
        : null;
}
