import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';

import { inDatabase } from '../access/own-staff.ts';
import { readGroup, saveGroup } from './settings-page.ts';

const BIRD_KEY = 'birdKey';

export async function switchSmsOn(owner: Page): Promise<void> {
    const { content } = await readGroup(owner, SettingGroup.Keys);
    await saveGroup(
        owner,
        SettingGroup.Keys,
        { ...content, smsEnabled: true },
        { [BIRD_KEY]: 'bk_eu1_invented' },
    );
}

export async function switchSmsOff(): Promise<void> {
    await inDatabase(
        (sql) =>
            sql`update "setting" set "encrypted_keys" = "encrypted_keys" - ${BIRD_KEY}::text where "group" = ${SettingGroup.Keys}`,
    );
}
