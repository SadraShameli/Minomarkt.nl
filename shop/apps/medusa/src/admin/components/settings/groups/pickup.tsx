import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { NumberField } from '../fields.tsx';
import { Block, SettingsForm } from '../settings-form.tsx';

const MINUTES_STEP = 5;

export function PickupGroup() {
    return (
        <SettingsForm group={SettingGroup.Pickup}>
            <Block name="pickup.times">
                <NumberField name="slotMinutes" step={MINUTES_STEP} />
                <NumberField name="ordersPerSlot" />
                <NumberField name="leadMinutes" />
                <NumberField name="holdMinutes" />
                <NumberField name="daysAhead" />
            </Block>
        </SettingsForm>
    );
}
