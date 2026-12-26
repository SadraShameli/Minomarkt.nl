import { Text } from '@medusajs/ui';
import { ShopMode } from '@minomarkt/shared/mode';
import {
    BotKey,
    botKeyName,
    ChatService,
} from '@minomarkt/shared/settings/telegram';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { BotButtons, BotConnection, BOTS_KEY } from '../bot-connection.tsx';
import { ChatsForm } from '../chats-form.tsx';
import { ChoiceField, SwitchField, TextField } from '../fields.tsx';
import { KeyField, KeyStateBadge } from '../key-field.tsx';
import { ListField } from '../list-field.tsx';
import { useSettingValue } from '../notice.tsx';
import { useSettingsPlace } from '../settings-context.ts';
import { Block, SettingsForm } from '../settings-form.tsx';

const ID_LENGTH = 8;

function makeBot() {
    return {
        enabled: true,
        id: crypto.randomUUID().slice(0, ID_LENGTH),
        localWebhookUrl: '',
        type: ChatService.Telegram,
    };
}

function BotFields({ name }: { readonly name: string }) {
    const { facts } = useSettingsPlace();
    const { t } = useTranslation('settings');
    const id = String(useSettingValue(`${name}.id`));
    return (
        <>
            <BotConnection bot={id} />
            <ChoiceField
                choices={Object.values(ChatService)}
                name={`${name}.type`}
            />
            <SwitchField name={`${name}.enabled`} />
            <KeyField
                key={id}
                name={botKeyName(id, BotKey.Token)}
                textName="bots.token"
            />
            <div className="flex items-center gap-x-2">
                <Text size="small" weight="plus">
                    {t('fields.telegram.bots.webhookSecret.label')}
                </Text>
                <KeyStateBadge name={botKeyName(id, BotKey.WebhookSecret)} />
            </div>
            {facts.mode === ShopMode.Local && (
                <TextField name={`${name}.localWebhookUrl`} type="url" />
            )}
        </>
    );
}

export function TelegramGroup() {
    return (
        <>
            <SettingsForm alsoReads={BOTS_KEY} group={SettingGroup.Telegram}>
                <Block name="telegram.bots">
                    <ListField makeItem={makeBot} name="bots">
                        {(name) => <BotFields name={name} />}
                    </ListField>
                    <BotButtons />
                </Block>
            </SettingsForm>
            <ChatsForm />
        </>
    );
}
