import type { MedusaContainer } from '@medusajs/framework/types';
import { CHAT_MESSAGES } from '@minomarkt/emails';
import {
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { subDays } from 'date-fns';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';
import {
    DAYS_WITH_PERSONAL_DATA,
    emptyFile,
    emptyText,
    forgetEach,
    type Forgotten,
} from '~/telegram/forget';
import { forgetShown, readShownTooLong } from '~/telegram/session-store';
import { SubjectType } from '~/workflows/messages/person-message';

const MESSAGES_PER_TURN = 500;

async function forgetAlerts(scope: MedusaContainer): Promise<Forgotten> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const alerts = await system.listMessages(
        {
            channel: MessageChannel.Telegram,
            $or: [
                { subject: { $like: `${SubjectType.Order}:%` } },
                {
                    kind: [
                        AlertKind.StockBelow,
                        AlertKind.PointsNegative,
                        AlertKind.MessageFailed,
                        ...CHAT_MESSAGES.entries
                            .filter(({ isProtected }) => isProtected)
                            .map(({ kind }) => kind),
                    ],
                },
            ],
            sent_at: { $lte: subDays(new Date(), DAYS_WITH_PERSONAL_DATA) },
            service_number: { $ne: null },
            state: MessageState.Sent,
        },
        {
            order: { sent_at: 'ASC' },
            select: ['id', 'place', 'service_number'],
            take: MESSAGES_PER_TURN,
        },
    );
    const chats = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramChats(
            { id: alerts.flatMap(({ place }) => place ?? []) },
            { select: ['id', 'bot', 'chat_id'], take: null },
        );
    const chatOf = new Map(chats.map((chat) => [chat.id, chat]));
    const found = alerts.flatMap(({ id, place, service_number }) => {
        const chat = chatOf.get(place ?? '');
        return chat
            ? [
                  {
                      bot: chat.bot,
                      chat: chat.chat_id,
                      id,
                      messageId: Number(service_number),
                  },
              ]
            : [];
    });
    const close = (id: string) =>
        system.updateMessages({ id, service_number: null });
    const known = new Set(found.map(({ id }) => id));
    const lost = alerts.filter(({ id }) => !known.has(id));
    if (lost.length > 0) {
        await system.updateMessages(
            lost.map(({ id }) => ({ id, service_number: null })),
        );
    }
    return forgetEach(
        found,
        ({ bot }) => bot,
        async (alert, api) => {
            await emptyText(api, alert);
            await close(alert.id);
        },
    );
}

async function forgetScreens(scope: MedusaContainer): Promise<Forgotten> {
    return forgetEach(
        await readShownTooLong(scope, MESSAGES_PER_TURN),
        ({ bot }) => bot,
        async (shown, api) => {
            await (shown.isFile
                ? emptyFile(api, shown)
                : emptyText(api, shown));
            await forgetShown(scope, shown);
        },
    );
}

export async function forgetMessages(
    scope: MedusaContainer,
): Promise<Forgotten> {
    const alerts = await forgetAlerts(scope);
    const screens = await forgetScreens(scope);
    return {
        done: alerts.done + screens.done,
        failed: alerts.failed + screens.failed,
    };
}
