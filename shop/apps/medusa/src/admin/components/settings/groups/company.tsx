import { SocialIcon } from '@minomarkt/shared/shapes/site-settings';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ChoiceField, NumberField, TextField } from '../fields.tsx';
import { ListField } from '../list-field.tsx';
import { Notice, useSettingValue } from '../notice.tsx';
import { PhotoField } from '../photo-field.tsx';
import { Block, SettingsForm } from '../settings-form.tsx';

const COORDINATE_STEP = 0.000_001;

function CompanyBlock() {
    const legalName = useSettingValue('legalName');
    const vat = useSettingValue('vat');
    return (
        <Block name="company.company">
            <Notice
                isWarning
                name="legalNameMissing"
                when={legalName === ''}
            />
            <Notice isWarning name="vatMissing" when={vat === ''} />
            <TextField name="legalName" />
            <TextField name="kvk" />
            <TextField name="vat" />
        </Block>
    );
}

export function CompanyGroup() {
    return (
        <SettingsForm group={SettingGroup.Company}>
            <Block name="company.branding">
                <PhotoField name="logo" />
            </Block>
            <CompanyBlock />
            <Block name="company.contact">
                <TextField name="phone" type="tel" />
                <TextField name="email" type="email" />
            </Block>
            <Block name="company.address">
                <TextField name="address.street" />
                <TextField name="address.postcode" />
                <TextField name="address.city" />
                <TextField name="address.locality" />
                <NumberField name="address.latitude" step={COORDINATE_STEP} />
                <NumberField name="address.longitude" step={COORDINATE_STEP} />
            </Block>
            <Block name="company.socials">
                <ListField
                    makeItem={() => ({ icon: null, name: '', url: '' })}
                    name="socials"
                >
                    {(name) => (
                        <>
                            <TextField name={`${name}.name`} />
                            <TextField name={`${name}.url`} type="url" />
                            <ChoiceField
                                choices={Object.values(SocialIcon)}
                                isNullable
                                name={`${name}.icon`}
                            />
                        </>
                    )}
                </ListField>
            </Block>
        </SettingsForm>
    );
}
