import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useFormContext, useFormState } from 'react-hook-form';

import { NumberField, SwitchField, TextField } from '../fields.tsx';
import { Notice } from '../notice.tsx';
import type { SettingsFormValues } from '../settings-context.ts';
import { Block, SettingsForm } from '../settings-form.tsx';
import { RestartAction } from '../system-actions.tsx';

const SHARE_STEP = 0.01;

function ServerBlock() {
    const { control } = useFormContext<SettingsFormValues>();
    const { dirtyFields } = useFormState({ control });
    const isChanged = Boolean(dirtyFields.content?.serverDsn);
    return (
        <Block name="errors.server">
            <TextField name="serverDsn" type="url" />
            <Notice name="restart" when={isChanged} />
            <RestartAction />
            <NumberField name="serverTraces" step={SHARE_STEP} />
        </Block>
    );
}

export function ErrorsGroup() {
    return (
        <SettingsForm group={SettingGroup.Errors}>
            <Block name="errors.general">
                <SwitchField name="enabled" />
                <TextField name="environment" />
                <SwitchField name="sendPersonalData" />
            </Block>
            <ServerBlock />
            <Block name="errors.browser">
                <TextField name="browserDsn" type="url" />
                <NumberField name="browserTraces" step={SHARE_STEP} />
                <NumberField name="sessionReplays" step={SHARE_STEP} />
                <NumberField name="errorReplays" step={SHARE_STEP} />
            </Block>
        </SettingsForm>
    );
}
