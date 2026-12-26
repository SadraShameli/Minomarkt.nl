import type { MedusaContainer } from '@medusajs/framework/types';
import { botsOn } from '@minomarkt/shared/settings/telegram';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readSettings } from '../../modules/system/settings/read.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';

export async function readOpenChats(scope: MedusaContainer) {
    const [settings, chats] = await Promise.all([
        readSettings(SettingGroup.Telegram),
        scope
            .resolve<TelegramService>(TELEGRAM_MODULE)
            .listTelegramChats({ on: true }),
    ]);
    const ids = new Set(botsOn(settings).map(({ id }) => id));
    return chats.filter(({ bot }) => ids.has(bot));
}

export type OpenChat = Awaited<ReturnType<typeof readOpenChats>>[number];
