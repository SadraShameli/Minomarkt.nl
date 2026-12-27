import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { BotKey, botKeyName } from '@minomarkt/shared/settings/telegram';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readInput } from '~/api/read-input';
import { TELEGRAM_SECRET_HEADER } from '~/api/rules/telegram';
import { isSameSecret } from '~/lib/same-secret';
import { throwUnauthorized } from '~/lib/session';
import { readKey } from '~/modules/system/settings/read';
import { readBots } from '~/telegram/connection';
import { saveTelegramUpdate } from '~/workflows/telegram/save-telegram-update';

const TRY_AGAIN_LATER = 503;

const TelegramMessage = z.looseObject({
    update_id: z.number().int().nonnegative(),
});

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const { body, params, scope } = request;
    const bot = (await readBots()).find(({ id }) => id === params.channel);
    if (bot === undefined) {
        response.sendStatus(200);
        return;
    }
    const secret = await readKey(
        SettingGroup.Telegram,
        botKeyName(bot.id, BotKey.WebhookSecret),
    );
    if (!secret.ok) {
        response.sendStatus(TRY_AGAIN_LATER);
        return;
    }
    if (!isSameSecret(request.get(TELEGRAM_SECRET_HEADER), secret.value)) {
        throwUnauthorized();
    }
    const content = readInput(TelegramMessage, body);
    await saveTelegramUpdate(scope).run({
        input: { bot: bot.id, content, number: content.update_id },
    });
    response.sendStatus(200);
}
