import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ContentRow } from '../content-row.tsx';
import { ChoiceField, SwitchField } from '../fields.tsx';
import { Notice, useSettingValue } from '../notice.tsx';
import { useSettingsPlace } from '../settings-context.ts';
import { Block, SettingsForm } from '../settings-form.tsx';

function OfferBlock() {
    const {
        facts: { welcomeCoupons },
    } = useSettingsPlace();
    const chosen = useSettingValue('promotionId');
    const isGone =
        chosen !== null && !welcomeCoupons.some(({ id }) => id === chosen);
    return (
        <Block name="welcome.offer">
            <Notice isWarning name="gone" when={isGone} />
            <SwitchField name="enabled" />
            <ChoiceField
                choices={welcomeCoupons.map(({ id }) => id)}
                isNullable
                labels={Object.fromEntries(
                    welcomeCoupons.map(({ code, id }) => [id, code]),
                )}
                name="promotionId"
            />
            <ContentRow name="welcome" />
        </Block>
    );
}

export function WelcomeGroup() {
    return (
        <SettingsForm group={SettingGroup.Welcome}>
            <OfferBlock />
        </SettingsForm>
    );
}
