import { ShopMode } from '@minomarkt/shared/mode';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readFromShop } from '~/admin/components/access/read-shop';

import { KeyState } from './settings-context';

const Content = z.record(z.string(), z.unknown());

const MessageSwitch = z.object({
    group: z.string().nullable(),
    kind: z.string(),
    label: z.string(),
});

const Facts = z.object({
    alertSwitches: z.array(MessageSwitch),
    brevoAddress: z.string().nullable(),
    messageSwitches: z.array(MessageSwitch),
    mode: z.enum(ShopMode),
    mollieKey: z.enum(['live', 'test']).nullable(),
    siteAddress: z.string(),
    waitingMailbox: z.string().nullable(),
    welcomeCoupons: z.array(z.object({ code: z.string(), id: z.string() })),
});

export type Facts = z.infer<typeof Facts>;

const LoadedSettings = z.object({
    content: Content,
    facts: Facts,
    keys: z.record(z.string(), z.enum(KeyState)),
    version: z.string().nullable(),
});

export type LoadedSettings = z.infer<typeof LoadedSettings>;

const SettingVersion = z.object({
    content: Content,
    id: z.string(),
    person: z.object({ name: z.string() }).nullable(),
    time: z.string(),
});

export type SettingVersion = z.infer<typeof SettingVersion>;

const SettingVersions = z.object({ versions: z.array(SettingVersion) });

export function addressOf(group: SettingGroup) {
    return `/admin/shop/settings/${group}` as const;
}

export function settingsKey(group: SettingGroup) {
    return ['shop', 'settings', group] as const;
}

export function readSettings(group: SettingGroup): Promise<LoadedSettings> {
    return readFromShop(addressOf(group), LoadedSettings);
}

export async function readVersions(
    group: SettingGroup,
): Promise<readonly SettingVersion[]> {
    const address = `${addressOf(group)}/versions` as const;
    return (await readFromShop(address, SettingVersions)).versions;
}

export function lastChangeOf(
    versions: readonly SettingVersion[],
    isOn: (version: SettingVersion) => boolean,
): SettingVersion | null {
    const [newest] = versions;
    if (!newest) {
        return null;
    }
    const other = versions.findIndex(
        (version) => isOn(version) !== isOn(newest),
    );
    return (other === -1 ? versions.at(-1) : versions[other - 1]) ?? null;
}
