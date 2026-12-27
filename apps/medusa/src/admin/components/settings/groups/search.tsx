import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { SwitchField, TextField } from '~/admin/components/fields';

import { KeyField } from '../key-field.tsx';
import { Notice } from '../notice.tsx';
import { Block, SettingsForm } from '../settings-form.tsx';

export function SearchGroup() {
    return (
        <SettingsForm group={SettingGroup.Search}>
            <Block name="search.algolia">
                <Notice name="ownSearch" />
                <Notice name="rebuild" />
                <SwitchField name="enabled" />
                <TextField name="appId" />
                <TextField name="searchKey" />
                <KeyField name="writeKey" />
            </Block>
        </SettingsForm>
    );
}
