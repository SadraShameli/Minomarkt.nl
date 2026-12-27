import { Code, Copy, Text } from '@medusajs/ui';
import { NewsletterProvider } from '@minomarkt/shared/settings/newsletter';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { ChoiceField, SwitchField, TextField } from '../fields.tsx';
import { KeyField, KeyStateBadge } from '../key-field.tsx';
import { useSettingsPlace } from '../settings-context.ts';
import { Block, SettingsForm } from '../settings-form.tsx';

const SECRET = 'webhookSecret';

function WebhookBlock() {
    const {
        facts: { brevoAddress },
    } = useSettingsPlace();
    const { t } = useTranslation('settings');
    return (
        <Block name="newsletter.webhook">
            <div className="flex items-center gap-x-2">
                <Text size="small" weight="plus">
                    {t(`fields.newsletter.${SECRET}.label`)}
                </Text>
                <KeyStateBadge name={SECRET} />
            </div>
            <Text className="text-ui-fg-subtle" size="small">
                {t(`fields.newsletter.${SECRET}.hint`)}
            </Text>
            <Text size="small">
                {t(
                    brevoAddress === null
                        ? 'notices.newsletter.noAddress'
                        : 'notices.newsletter.address',
                )}
            </Text>
            {brevoAddress !== null && (
                <div className="flex items-center gap-x-2">
                    <Code className="break-all">{brevoAddress}</Code>
                    <Copy content={brevoAddress} />
                </div>
            )}
        </Block>
    );
}

export function NewsletterGroup() {
    return (
        <SettingsForm group={SettingGroup.Newsletter}>
            <Block name="newsletter.general">
                <SwitchField name="enabled" />
                <ChoiceField
                    choices={Object.values(NewsletterProvider)}
                    name="provider"
                />
            </Block>
            <Block name="newsletter.brevo">
                <KeyField name="brevoKey" />
                <TextField name="brevoListId" />
                <TextField name="brevoTemplateId" />
            </Block>
            <WebhookBlock />
        </SettingsForm>
    );
}
