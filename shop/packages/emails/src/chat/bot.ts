import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { type TelegramValues, telegramText } from '../lib/alert-texts.ts';
import { defineAlert, type Told, toSettings } from './alert.ts';

function tell(values: TelegramValues): Told {
    return {
        ...telegramText(values),
        links: [toSettings(SettingGroup.Telegram)],
    };
}

export const botRemoved = defineAlert(AlertKind.BotRemoved, {
    label: 'Bot verwijderd uit een chat',
    tell,
});

export const botBlocked = defineAlert(AlertKind.BotBlocked, {
    label: 'Bot geblokkeerd',
    tell,
});

export const botPromoted = defineAlert(AlertKind.BotPromoted, {
    label: 'Bot is beheerder van een chat',
    tell,
});

export const chatRenumbered = defineAlert(AlertKind.ChatRenumbered, {
    label: 'Groep heeft een nieuw nummer',
    tell,
});
