import { LimitName } from '@minomarkt/shared/limits';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method, ProofPlace } from './types.ts';
import type { PartRules } from './types.ts';

export const TELEGRAM_SECRET_HEADER = 'x-telegram-bot-api-secret-token';

export const telegram: PartRules = {
    rules: [
        {
            address: '/wp-json/mino/v1/telegram/webhook/:channel',
            limit: [LimitName.ChatWebhookVolume, LimitName.ChatWebhookAuthFail],
            method: Method.Post,
            proof: { name: TELEGRAM_SECRET_HEADER, place: ProofPlace.Header },
            role: Access.Machine,
        },
        {
            action: StaffAction.TelegramCommands,
            address: '/admin/shop/telegram/commands',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.TelegramConnect,
            address: '/admin/shop/telegram/connect',
            method: Method.Post,
            role: Access.Owner,
        },
    ],
};
