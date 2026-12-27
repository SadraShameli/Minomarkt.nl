import { OutsideService } from '@minomarkt/shared/mode';
import type { SettingKey } from '@minomarkt/shared/settings/groups';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { KeyGroup } from './row.ts';

const GOOGLE: Readonly<
    Record<SettingKey<typeof SettingGroup.Google>, OutsideService>
> = {
    clientSecret: OutsideService.Google,
    refreshToken: OutsideService.Google,
    customerClientSecret: OutsideService.GoogleSignIn,
    measurementSecret: OutsideService.Statistics,
};

const KEYS: Readonly<
    Record<SettingKey<typeof SettingGroup.Keys>, OutsideService>
> = {
    googleMapsKey: OutsideService.Google,
    postcodeKey: OutsideService.AddressLookup,
    postcodeSecret: OutsideService.AddressLookup,
    birdKey: OutsideService.Sms,
    mollieKey: OutsideService.Mollie,
    lettermintKey: OutsideService.Mail,
    lettermintTeamKey: OutsideService.Mail,
    lettermintSigningSecret: OutsideService.Mail,
};

type ServiceOfKey = {
    readonly [Group in KeyGroup]: (name: SettingKey<Group>) => OutsideService;
};

const SERVICES: ServiceOfKey = {
    [SettingGroup.Google]: (name) => GOOGLE[name],
    [SettingGroup.Keys]: (name) => KEYS[name],
    [SettingGroup.Newsletter]: () => OutsideService.Brevo,
    [SettingGroup.Search]: () => OutsideService.Algolia,
    [SettingGroup.Telegram]: () => OutsideService.Telegram,
};

export function serviceOf<Group extends KeyGroup>(
    group: Group,
    name: SettingKey<Group>,
): OutsideService {
    return SERVICES[group](name);
}
