import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { NumberField, TextField } from '~/admin/components/fields';

import { Block, SettingsForm } from '../settings-form.tsx';

export function ReviewsGroup() {
    return (
        <SettingsForm group={SettingGroup.Reviews}>
            <Block name="reviews.requests">
                <TextField name="googleUrl" type="url" />
                <NumberField name="delayHours" />
                <NumberField name="pauseDays" />
            </Block>
        </SettingsForm>
    );
}
