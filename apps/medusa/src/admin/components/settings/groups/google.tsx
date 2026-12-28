import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useFormContext, useFormState } from 'react-hook-form';

import { SwitchField, TextField } from '~/admin/components/fields';
import { GoogleConnection } from '~/admin/components/google/connection';
import { GoogleMenuPreview } from '~/admin/components/google/menu-preview';
import { KeyField } from '~/admin/components/settings/key-field';
import { Notice } from '~/admin/components/settings/notice';
import type { SettingsFormValues } from '~/admin/components/settings/settings-context';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

const CONNECTION_KEY = ['shop', 'google', 'connection'] as const;

function ProfileBlock() {
    const { control } = useFormContext<SettingsFormValues>();
    const { errors } = useFormState({ control });
    return (
        <Block name="google.profile">
            <Notice
                isWarning
                name="permission"
                when={errors.content?.permissions !== undefined}
            />
            <SwitchField name="menuEnabled" />
            <TextField name="accountId" />
            <TextField name="locationId" />
        </Block>
    );
}

export function GoogleGroup() {
    return (
        <>
            <GoogleConnection />
            <SettingsForm
                alsoReads={[CONNECTION_KEY]}
                group={SettingGroup.Google}
            >
                <Block name="google.client">
                    <TextField name="clientId" />
                    <KeyField name="clientSecret" />
                </Block>
                <ProfileBlock />
                <Block name="google.figures">
                    <TextField name="analyticsPropertyId" />
                    <TextField name="searchConsoleSite" />
                </Block>
                <Block name="google.customers">
                    <Notice name="restart" />
                    <TextField name="customerClientId" />
                    <KeyField name="customerClientSecret" />
                </Block>
                <Block name="google.statistics">
                    <TextField name="tagManagerId" />
                    <TextField name="measurementId" />
                    <KeyField name="measurementSecret" />
                </Block>
                <Block name="google.merchant">
                    <TextField name="merchantAccountId" />
                    <TextField name="merchantDataSource" />
                </Block>
            </SettingsForm>
            <GoogleMenuPreview />
        </>
    );
}
