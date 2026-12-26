import { ShopMode } from '@minomarkt/shared/mode';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { SwitchField, TextField } from '../fields.tsx';
import { KeyField } from '../key-field.tsx';
import { Notice, useHasKey, useSettingValue } from '../notice.tsx';
import type { Facts } from '../read-settings.ts';
import { useSettingsPlace } from '../settings-context.ts';
import { Block, SettingsForm } from '../settings-form.tsx';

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
    const isOn = useSettingValue('smsEnabled') === true;
    return (
        <Block name="keys.sms">
            <Notice isWarning name="birdMissing" when={isOn && !hasKey} />
            <SwitchField name="smsEnabled" />
            <KeyField name="birdKey" />
            <TextField name="birdSender" />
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
            </Block>
            <Block name="keys.addresses">
                <Notice name="postcodeBoth" />
                <KeyField name="postcodeKey" />
                <KeyField name="postcodeSecret" />
            </Block>
        </SettingsForm>
    );
}
