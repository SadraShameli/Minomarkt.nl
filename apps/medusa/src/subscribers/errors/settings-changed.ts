import { ShopEvent } from '@minomarkt/shared/events';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { FinderJob, listen } from '~/lib/listen';
import { writeErrorSettings } from '~/workflows/running/write-error-settings';

const listener = listen(
    ShopEvent.SettingsChanged,
    'errors/settings-changed',
    async ({ content: { group } }) => {
        if (group === SettingGroup.Errors) {
            await writeErrorSettings();
        }
    },
    { foundBy: FinderJob.ErrorSettings },
);

export default listener;
export const config = listener.config;
