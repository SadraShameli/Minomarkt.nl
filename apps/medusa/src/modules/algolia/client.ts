import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { type Algoliasearch, algoliasearch } from 'algoliasearch';

import { readKey, readSettings } from '../system/settings/read.ts';

export async function openAlgolia(
    list?: string,
): Promise<Algoliasearch | null> {
    if (!mayLeave(OutsideService.Algolia, list)) {
        return null;
    }
    const { appId, enabled } = await readSettings(SettingGroup.Search, {
        fresh: true,
    });
    if (!enabled || appId === '') {
        return null;
    }
    const key = await readKey(SettingGroup.Search, 'writeKey');
    return key.ok ? algoliasearch(appId, key.value) : null;
}
