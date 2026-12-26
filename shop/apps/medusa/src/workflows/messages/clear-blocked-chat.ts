import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import type { BlockedChat } from './report-blocked-chat.ts';

const clearBlockedMark = createStep(
    'clear-blocked-mark',
    async (input: BlockedChat, { container }) => {
        const telegram = container.resolve<TelegramService>(TELEGRAM_MODULE);
        const [chat] = await telegram.listTelegramChats({
            bot: input.bot,
            chat_id: input.chat,
            last_fault: AlertKind.BotBlocked,
        });
        if (chat) {
            await telegram.updateTelegramChats({
                id: chat.id,
                last_fault: null,
            });
        }
        return new StepResponse(undefined, chat?.id ?? null);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .updateTelegramChats({
                    id,
                    last_fault: AlertKind.BotBlocked,
                });
        }
    },
);

export const clearBlockedChat = createWorkflow(
    'clear-blocked-chat',
    (input: BlockedChat) => new WorkflowResponse(clearBlockedMark(input)),
);
