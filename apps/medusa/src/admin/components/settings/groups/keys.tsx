import { ShopMode } from '@minomarkt/shared/mode';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { SwitchField, TextField } from '~/admin/components/fields';
import { KeyField } from '~/admin/components/settings/key-field';
import { Notice, useHasKey } from '~/admin/components/settings/notice';
import type { Facts } from '~/admin/components/settings/read-settings';
import { useSettingsPlace } from '~/admin/components/settings/settings-context';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

function noteOfMollie({ mode, mollieKey }: Facts): string | null {
    if (mollieKey === null) {
        return null;
    }
    if (mollieKey === 'test') {
        return 'mollieTest';
    }
    return mode === ShopMode.Live ? 'mollieLive' : 'mollieNotUsed';
}

function MollieBlock() {
    const { facts } = useSettingsPlace();
    const { t } = useTranslation('settings');
    const note = noteOfMollie(facts);
    return (
        <Block name="keys.mollie">
            <KeyField
                name="mollieKey"
                note={note === null ? undefined : t(`notices.keys.${note}`)}
            />
            <TextField name="mollieProfileId" />
        </Block>
    );
}

function MailBlock() {
    const hasKey = useHasKey('lettermintKey');
    return (
        <Block name="keys.mail">
            <Notice isWarning name="lettermintMissing" when={!hasKey} />
            <KeyField name="lettermintKey" />
            <KeyField name="lettermintTeamKey" />
            <KeyField name="lettermintSigningSecret" />
        </Block>
    );
}

function SmsBlock() {
    const hasKey = useHasKey('birdKey');
    return (
        <Block name="keys.sms">
            <Notice name="birdMissing" when={!hasKey} />
            <SwitchField name="smsEnabled" />
            <KeyField name="birdKey" />
            <TextField name="birdSender" />
        </Block>
    );
}

function AddressesBlock() {
    const hasKey = useHasKey('postcodeKey');
    const hasSecret = useHasKey('postcodeSecret');
    return (
        <Block name="keys.addresses">
            <Notice name="postcodeOff" when={!hasKey && !hasSecret} />
            <Notice name="postcodeBoth" when={hasKey !== hasSecret} />
            <KeyField name="postcodeKey" />
            <KeyField name="postcodeSecret" />
        </Block>
    );
}

export function KeysGroup() {
    return (
        <SettingsForm group={SettingGroup.Keys}>
            <MollieBlock />
            <MailBlock />
            <SmsBlock />
            <Block name="keys.maps">
                <KeyField name="googleMapsKey" />
                <TextField name="googleMapsPlaceId" />
                <TextField name="googleMapsPlaceName" />
                <TextField name="shopGoogleMapsPlaceId" />
            </Block>
            <AddressesBlock />
        </SettingsForm>
    );
}
