import {
    BotKey,
    botKeyName,
    ChatService,
    TelegramSettings,
} from '@minomarkt/shared/settings/telegram';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';

import { saveGroup, sendConfirmed } from './settings-page.ts';
import { putGroupBack, readStoredGroup } from './stored-group.ts';

export const BOT = 'proefbot';
export const BOT_TOKEN = '7000000001:invented-token-of-the-pretend-telegram';

export function connectBot(owner: Page): Promise<void> {
    return sendConfirmed(owner, '/admin/shop/telegram/connect', {});
}

export async function withPretendBot(
    owner: Page,
    work: () => Promise<void>,
): Promise<void> {
    const before = await readStoredGroup(SettingGroup.Telegram);
    const { bots } = TelegramSettings.parse(before.setting?.content ?? {});
    try {
        await saveGroup(
            owner,
            SettingGroup.Telegram,
            {
                bots: [
                    ...bots.map((bot) => ({ ...bot, enabled: false })),
                    {
                        enabled: true,
                        id: BOT,
                        localWebhookUrl: '',
                        type: ChatService.Telegram,
                    },
                ],
            },
            { [botKeyName(BOT, BotKey.Token)]: BOT_TOKEN },
        );
        await connectBot(owner);
        await work();
    } finally {
        await putGroupBack(before);
    }
}
