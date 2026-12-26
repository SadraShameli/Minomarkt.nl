import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { withRedis } from '../../lib/redis.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

export const ERROR_SETTINGS = 'settings:errors';

export async function writeErrorSettings(): Promise<void> {
    const settings = await readSettings(SettingGroup.Errors, { fresh: true });
    await withRedis((redis) =>
        redis.set(ERROR_SETTINGS, JSON.stringify(settings)),
    );
}
