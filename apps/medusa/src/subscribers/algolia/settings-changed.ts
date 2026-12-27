import { ShopEvent } from '@minomarkt/shared/events';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { FinderJob, listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';
import { readSettings } from '~/modules/system/settings/read';
import algolia, { FULL_REBUILD } from '~/outside-copies/algolia';

const REBUILDING_FIELDS = new Set(['enabled', 'appId', 'writeKey']);

const listener = listen(
    ShopEvent.SettingsChanged,
    'algolia/settings-changed',
    async ({ content: { fields, group }, scope }) => {
        if (
            group !== SettingGroup.Search ||
            !fields.some((field) => REBUILDING_FIELDS.has(field))
        ) {
            return;
        }
        const { enabled } = await readSettings(group, { fresh: true });
        if (enabled) {
            await sendOutsideCopy(scope, algolia, FULL_REBUILD);
        }
    },
    { foundBy: FinderJob.RefreshSearch },
);

export default listener;
export const config = listener.config;
