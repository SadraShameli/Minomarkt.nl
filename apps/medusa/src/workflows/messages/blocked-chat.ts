import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';

import { raiseAlert } from './raise-alert.ts';

const KNOWN_FAULTS: ReadonlySet<string | null> = new Set([
    AlertKind.BotBlocked,
    AlertKind.BotRemoved,
]);

export interface BlockedChat {
    readonly bot: string;
    readonly chat: string;
}

interface MarkedChat {
    readonly day: string;
    readonly id: string;
    readonly label: string;
}

interface EarlierFault {
    readonly id: string;
    readonly last_fault: string | null;
}

const markBlockedChat = createStep(
    'mark-blocked-chat',
    async (input: BlockedChat, { container }) => {
        const telegram = container.resolve<TelegramService>(TELEGRAM_MODULE);
        const [chat] = await telegram.listTelegramChats({
            bot: input.bot,
            chat_id: input.chat,
        });
        if (!chat || KNOWN_FAULTS.has(chat.last_fault)) {
            return new StepResponse<MarkedChat | null, EarlierFault | null>(
                null,
                null,
            );
        }
        const { id, label, last_fault } = chat;
        await telegram.updateTelegramChats({
            id,
            last_fault: AlertKind.BotBlocked,
        });
        return new StepResponse<MarkedChat | null, EarlierFault | null>(
            { day: dayOf(new Date()), id, label },
            { id, last_fault },
        );
    },
    async (earlier, { container }) => {
        if (earlier) {
            await container
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .updateTelegramChats(earlier);
        }
    },
);

export const reportBlockedChat = createWorkflow(
    'report-blocked-chat',
    (input: BlockedChat) => {
        const marked = markBlockedChat(input);
        when({ marked }, ({ marked }) => Boolean(marked)).then(() => {
            const subject = transform({ marked }, ({ marked }) => ({
                id: `${marked?.id}:${marked?.day}`,
                type: 'telegram_chat',
            }));
            const values = transform({ marked }, ({ marked }) => ({
                chat: marked?.label ?? '',
            }));
            raiseAlert(AlertKind.BotBlocked, subject, values);
        });
        return new WorkflowResponse(marked);
    },
);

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
