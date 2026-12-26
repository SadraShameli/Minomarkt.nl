import { autoRetry } from '@grammyjs/auto-retry';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { BotKey, botKeyName } from '@minomarkt/shared/settings/telegram';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { Api, type ApiClientOptions, type Transformer } from 'grammy';
import { z } from 'zod';

import { readEnvironment } from '../environment.ts';
import {
    faultNamed,
    SendFaultName,
    throwSendFault,
} from '../lib/sending.ts';
import { readKey, readSettings } from '../modules/system/settings/read.ts';

const LONGEST_ANSWER_SECONDS = 10;
const LONGEST_WAIT_SECONDS = 20;
const TRIES_AGAIN = 1;

const ToOneChat = z.object({ chat_id: z.union([z.number(), z.string()]) });

export interface Connection {
    readonly api: Api;
    readonly bot: string;
    readonly client: ApiClientOptions;
    readonly token: string;
}

function askLeave(botNumber: string): Transformer {
    return (call, method, payload, signal) => {
        const toOneChat = ToOneChat.safeParse(payload);
        const receiver = toOneChat.success
            ? String(toOneChat.data.chat_id)
            : botNumber;
        return mayLeave(OutsideService.Telegram, receiver)
            ? call(method, payload, signal)
            : throwSendFault(faultNamed(SendFaultName.HeldBack));
    };
}

export function connectWith(bot: string, token: string): Connection {
    const pretendTelegram = readEnvironment().TELEGRAM_API_ROOT;
    const [botNumber = ''] = token.split(':', 1);
    const client = {
        timeoutSeconds: LONGEST_ANSWER_SECONDS,
        ...(pretendTelegram === undefined
            ? {}
            : { apiRoot: pretendTelegram.replace(/\/$/, '') }),
    };
    const api = new Api(token, client);
    api.config.use(
        ...(pretendTelegram === undefined ? [askLeave(botNumber)] : []),
        autoRetry({
            maxDelaySeconds: LONGEST_WAIT_SECONDS,
            maxRetryAttempts: TRIES_AGAIN,
            rethrowHttpErrors: true,
            rethrowInternalServerErrors: true,
        }),
    );
    return { api, bot, client, token };
}

export async function connectBot(bot: string): Promise<Connection | null> {
    const token = await readKey(
        SettingGroup.Telegram,
        botKeyName(bot, BotKey.Token),
    );
    return token.ok ? connectWith(bot, token.value) : null;
}

export async function readBots() {
    const { bots } = await readSettings(SettingGroup.Telegram, {
        fresh: true,
    });
    return bots.filter(({ enabled }) => enabled);
}
