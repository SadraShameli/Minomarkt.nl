import { writeErrorsSettings } from '@minomarkt/observing';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '~/environment';
import { readSettings } from '~/modules/system/settings/read';

export async function writeErrorSettings(): Promise<void> {
    await writeErrorsSettings(
        readEnvironment().REDIS_URL,
        await readSettings(SettingGroup.Errors, { fresh: true }),
    );
}
