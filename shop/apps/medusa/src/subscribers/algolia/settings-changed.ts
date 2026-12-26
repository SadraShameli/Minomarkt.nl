import { ShopEvent } from '@minomarkt/shared/events';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { FinderJob, listen } from '../../lib/listen.ts';
import { sendOutsideCopy } from '../../lib/outside-copy.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import algolia, { FULL_REBUILD } from '../../outside-copies/algolia.ts';

const REBUILDING_FIELDS = ['enabled', 'appId', 'writeKey'];

const listener = listen(
    ShopEvent.SettingsChanged,
    'algolia/settings-changed',
    async ({ content: { fields, group }, scope }) => {
        if (
            group !== SettingGroup.Search ||
            !fields.some((field) => REBUILDING_FIELDS.includes(field))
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
