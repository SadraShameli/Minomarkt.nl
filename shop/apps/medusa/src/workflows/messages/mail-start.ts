import type { MedusaContainer } from '@medusajs/framework/types';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { max, subMinutes } from 'date-fns';

import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

const MOVED_WITHIN_MINUTES = 1;

export function isFromThisShop(madeAt: Date, happenedAt: Date | null): boolean {
    return (
        happenedAt !== null &&
        happenedAt >= subMinutes(madeAt, MOVED_WITHIN_MINUTES)
    );
}

export async function readMailStart(
    scope: MedusaContainer,
    since: Date,
    kind: MessageKind,
): Promise<Date | null> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    if (!Object.entries(kinds).some(([name, on]) => name === kind && on)) {
        return null;
    }
    const [setting] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listSettings({ group: SettingGroup.Messages }, { take: 1 });
    return setting ? max([since, setting.updated_at]) : null;
}
