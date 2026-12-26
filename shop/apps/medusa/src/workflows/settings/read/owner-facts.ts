import { readMode, type ShopMode } from '@minomarkt/shared/mode';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '../../../environment.ts';
import { readKey } from '../../../modules/system/settings/read.ts';

const LIVE_KEY_PREFIX = 'live_';
const BREVO_PATH = '/wp-json/mino/v1/newsletter/brevo';

export const MollieKey = {
    Live: 'live',
    Test: 'test',
} as const;

export type MollieKey = (typeof MollieKey)[keyof typeof MollieKey];

export interface OwnerFacts {
    readonly brevoAddress: string | null;
    readonly mode: ShopMode;
    readonly mollieKey: MollieKey | null;
}

async function readMollieKey(): Promise<MollieKey | null> {
    const key = await readKey(SettingGroup.Keys, 'mollieKey');
    if (!key.ok) {
        return null;
    }
    return key.value.startsWith(LIVE_KEY_PREFIX)
        ? MollieKey.Live
        : MollieKey.Test;
}

async function readBrevoAddress(): Promise<string | null> {
    const secret = await readKey(SettingGroup.Newsletter, 'webhookSecret');
    if (!secret.ok) {
        return null;
    }
    const address = new URL(BREVO_PATH, readEnvironment().SITE_ADDRESS);
    address.searchParams.set('token', secret.value);
    return address.href;
}

export async function readOwnerFacts(group: SettingGroup): Promise<OwnerFacts> {
    return {
        brevoAddress:
            group === SettingGroup.Newsletter ? await readBrevoAddress() : null,
        mode: readMode(),
        mollieKey: group === SettingGroup.Keys ? await readMollieKey() : null,
    };
}
