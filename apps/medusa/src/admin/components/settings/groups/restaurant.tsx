import {
    AcceptedPayment,
    PriceRange,
} from '@minomarkt/shared/shapes/site-settings';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    ChoiceField,
    ChoicesField,
    SwitchField,
    TextField,
} from '~/admin/components/fields';
import { PhotoField } from '~/admin/components/photo-field';
import { ListField } from '~/admin/components/settings/list-field';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

export function RestaurantGroup() {
    return (
        <SettingsForm group={SettingGroup.Restaurant}>
            <Block name="restaurant.restaurant">
                <PhotoField name="photo" />
                <ListField makeItem={() => ''} name="alternateNames">
                    {(name) => <TextField name={name} />}
                </ListField>
                <ListField makeItem={() => ''} name="cuisines">
                    {(name) => <TextField name={name} />}
                </ListField>
                <ChoiceField
                    choices={Object.values(PriceRange)}
                    isNullable
                    name="priceRange"
                />
                <ChoicesField
                    choices={Object.values(AcceptedPayment)}
                    name="paymentAccepted"
                />
                <TextField name="areaServed" />
                <SwitchField name="acceptsReservations" />
            </Block>
            <Block name="restaurant.delivery">
                <TextField name="deliveryUrl" type="url" />
            </Block>
        </SettingsForm>
    );
}
