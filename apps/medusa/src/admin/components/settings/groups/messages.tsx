import { Alert, Container, Heading } from '@medusajs/ui';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { SwitchField, TextField } from '~/admin/components/fields';
import { useSettingsPlace } from '~/admin/components/settings/settings-context';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';

function MailboxBlock() {
    const {
        facts: { waitingMailbox },
    } = useSettingsPlace();
    const { t } = useTranslation('settings');
    return (
        <Block name="messages.mailbox">
            {waitingMailbox !== null && (
                <Alert variant="info">
                    {t('notices.messages.waiting', { address: waitingMailbox })}
                </Alert>
            )}
            <TextField name="shopMailbox" type="email" />
        </Block>
    );
}

function KindBlocks() {
    const {
        facts: { messageSwitches },
    } = useSettingsPlace();
    const groups = [...new Set(messageSwitches.map(({ group }) => group))];
    return groups.map((group) => (
        <Container className="flex flex-col gap-y-4" key={group}>
            <Heading level="h2">{group}</Heading>
            {messageSwitches
                .filter((one) => one.group === group)
                .map(({ kind, label }) => (
                    <SwitchField
                        key={kind}
                        label={label}
                        name={`kinds.${kind}`}
                    />
                ))}
        </Container>
    ));
}

function ChatBlock() {
    const {
        facts: { alertSwitches },
    } = useSettingsPlace();
    return alertSwitches.length === 0 ? null : (
        <Block name="messages.chat">
            {alertSwitches.map(({ kind, label }) => (
                <SwitchField
                    key={kind}
                    label={label}
                    name={`chatAlerts.${kind}`}
                />
            ))}
        </Block>
    );
}

export function MessagesGroup() {
    return (
        <SettingsForm group={SettingGroup.Messages}>
            <MailboxBlock />
            <KindBlocks />
            <ChatBlock />
        </SettingsForm>
    );
}
