import {
    DepositMode,
    PayMethod,
    VatDay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    ChoiceField,
    ChoicesField,
    MomentField,
    NumberField,
    SwitchField,
} from '~/admin/components/fields';
import { useSettingValue } from '~/admin/components/settings/notice';
import { OrderPass } from '~/admin/components/settings/order-pass';
import { OrderingSwitch } from '~/admin/components/settings/ordering-switch';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

function PayingBlock() {
    const ways = useSettingValue('waysToPay');
    const isOnline = Array.isArray(ways) && ways.includes(WayToPay.Online);
    return (
        <Block name="ordering.paying">
            <ChoicesField choices={Object.values(WayToPay)} name="waysToPay" />
            {isOnline && (
                <ChoicesField
                    choices={Object.values(PayMethod)}
                    name="payMethods"
                />
            )}
        </Block>
    );
}

export function OrderingGroup() {
    return (
        <>
            <OrderingSwitch />
            <OrderPass />
            <SettingsForm group={SettingGroup.Ordering}>
                <Block name="ordering.shopping">
                    <MomentField name="reopensAt" />
                    <SwitchField name="showPickupNote" />
                    <ChoiceField
                        choices={Object.values(DepositMode)}
                        closed={[DepositMode.Separate]}
                        name="depositMode"
                    />
                    <ChoiceField
                        choices={Object.values(VatDay)}
                        name="vatDay"
                    />
                </Block>
                <PayingBlock />
                <Block name="ordering.limits">
                    <NumberField name="maxItems" />
                    <NumberField name="maxWeightKg" />
                    <NumberField name="maxPerDish" />
                </Block>
                <Block name="ordering.checkout">
                    <SwitchField name="showSavedAddresses" />
                    <SwitchField name="withdrawalEnabled" />
                </Block>
                <Block name="ordering.cart">
                    <NumberField name="cartDays" />
                    <NumberField name="cartDaysAccount" />
                    <NumberField name="lowStockAt" />
                </Block>
            </SettingsForm>
        </>
    );
}
