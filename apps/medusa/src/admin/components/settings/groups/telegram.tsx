import { Text } from '@medusajs/ui';
import { ShopMode } from '@minomarkt/shared/mode';
import {
    BotKey,
    botKeyName,
    ChatService,
} from '@minomarkt/shared/settings/telegram';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { SwitchField, TextField } from '~/admin/components/fields';
import {
    BotButtons,
    BotConnection,
} from '~/admin/components/settings/bot-connection';
import { BOT_IDS_KEY, ChatsForm } from '~/admin/components/settings/chats-form';
import { KeyField, KeyStateBadge } from '~/admin/components/settings/key-field';
import { ListField } from '~/admin/components/settings/list-field';
import { useSettingValue } from '~/admin/components/settings/notice';
import { useSettingsPlace } from '~/admin/components/settings/settings-context';
import { Block, SettingsForm } from '~/admin/components/settings/settings-form';
import { STATUS_KEY } from '~/admin/components/status/read-status';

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
            <SettingsForm
                alsoReads={[STATUS_KEY, BOT_IDS_KEY]}
                group={SettingGroup.Telegram}
            >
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
