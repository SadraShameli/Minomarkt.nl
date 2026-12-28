import type { SettingKey } from '@minomarkt/shared/settings/groups';
import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readKey, readSettings } from './read';
import { KeyFault } from './row';

interface Freshness {
    readonly fresh?: boolean;
}

async function isFilledIn(
    name: SettingKey<typeof SettingGroup.Keys>,
): Promise<boolean> {
    const key = await readKey(SettingGroup.Keys, name);
    return key.ok || key.reason !== KeyFault.Missing;
}

export async function isSmsOn({
    fresh = false,
}: Freshness = {}): Promise<boolean> {
    const { smsEnabled } = await readSettings(SettingGroup.Keys, { fresh });
    return smsEnabled && isFilledIn('birdKey');
}

export async function readConfirmationWays({
    fresh = false,
}: Freshness = {}): Promise<ConfirmationWays> {
    const [{ kinds }, sms] = await Promise.all([
        readSettings(SettingGroup.Messages, { fresh }),
        isSmsOn({ fresh }),
    ]);
    return {
        confirmsByMail:
            kinds[MessageKind.OrderConfirmed] ||
            kinds[MessageKind.OrderReceivedShort],
        confirmsBySms: sms && kinds[MessageKind.OrderConfirmedSms],
    };
}

export async function isAddressSearchOn(): Promise<boolean> {
    const filledIn = await Promise.all([
        isFilledIn('postcodeKey'),
        isFilledIn('postcodeSecret'),
    ]);
    return filledIn.every(Boolean);
}
