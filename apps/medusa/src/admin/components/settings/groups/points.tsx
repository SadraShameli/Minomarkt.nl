import {
    PointsExpiry,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    ChoiceField,
    NumberField,
    SwitchField,
} from '~/admin/components/fields';
import { Notice, useSettingValue } from '~/admin/components/settings/notice';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

const HUNDREDTHS_PER_EURO = 10_000;
const CENTS_PER_EURO = 100;
const CENT = 0.01;
const TENTH = 0.1;

function MaximumFields() {
    const kind = useSettingValue('maximumKind');
    return (
        <>
            <ChoiceField
                choices={Object.values(PointsMaximum)}
                name="maximumKind"
            />
            {kind !== PointsMaximum.None && (
                <NumberField
                    name="maximumValue"
                    scale={kind === PointsMaximum.Fixed ? CENTS_PER_EURO : 1}
                    step={CENT}
                />
            )}
        </>
    );
}

function ExpiryFields() {
    const expiry = useSettingValue('expiry');
    return (
        <>
            <ChoiceField choices={Object.values(PointsExpiry)} name="expiry" />
            {expiry !== PointsExpiry.Never && <NumberField name="expiryDays" />}
        </>
    );
}

export function PointsGroup() {
    return (
        <SettingsForm group={SettingGroup.Points}>
            <Block name="points.general">
                <Notice name="onlyNew" />
                <SwitchField name="enabled" />
                <SwitchField name="reverseOnCancel" />
            </Block>
            <Block name="points.earning">
                <NumberField name="earnRate" step={TENTH} />
                <ChoiceField
                    choices={Object.values(PointsRounding)}
                    name="rounding"
                />
            </Block>
            <Block name="points.spending">
                <NumberField
                    name="pointValueHundredths"
                    scale={HUNDREDTHS_PER_EURO}
                    step={CENT}
                />
                <NumberField name="minimumPoints" />
                <MaximumFields />
            </Block>
            <Block name="points.expiry">
                <ExpiryFields />
            </Block>
        </SettingsForm>
    );
}
