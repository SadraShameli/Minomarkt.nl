import { Weekday } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ChoiceField, SwitchField, TextField } from '~/admin/components/fields';

import { ListField } from '../list-field.tsx';
import { Notice, useSettingValue } from '../notice.tsx';
import { Block, SettingsForm } from '../settings-form.tsx';

const WEEKDAYS = Object.values(Weekday);

function DayFields({ name }: { readonly name: string }) {
    const isClosed = useSettingValue(`${name}.closed`) === true;
    return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:items-end">
            <ChoiceField choices={WEEKDAYS} name={`${name}.day`} />
            {!isClosed && (
                <>
                    <TextField isNullable name={`${name}.opens`} type="time" />
                    <TextField isNullable name={`${name}.closes`} type="time" />
                </>
            )}
            <SwitchField name={`${name}.closed`} />
        </div>
    );
}

export function HoursGroup() {
    return (
        <SettingsForm group={SettingGroup.Hours}>
            <Block name="hours.groups">
                <Notice name="orders" />
                <ListField
                    makeItem={() => ({ days: [], isPickup: false, name: '' })}
                    name="groups"
                >
                    {(group) => (
                        <>
                            <TextField name={`${group}.name`} />
                            <SwitchField name={`${group}.isPickup`} />
                            <ListField
                                makeItem={() => ({
                                    closed: false,
                                    closes: null,
                                    day: Weekday.Monday,
                                    opens: null,
                                })}
                                name={`${group}.days`}
                            >
                                {(day) => <DayFields name={day} />}
                            </ListField>
                        </>
                    )}
                </ListField>
            </Block>
        </SettingsForm>
    );
}
