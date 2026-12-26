import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { raiseAlert } from '../messages/raise-alert.ts';

const NO_MESSAGE = 0;

export interface MoveChatInput {
    readonly bot: string;
    readonly from: string;
    readonly to: string;
}

interface MovedChat {
    readonly id: string;
    readonly label: string;
}

const changeNumber = createStep(
    'change-chat-number',
    async ({ bot, from, to }: MoveChatInput, { container }) => {
        const telegram = container.resolve<TelegramService>(TELEGRAM_MODULE);
        const [[chat], [taken]] = await Promise.all([
            telegram.listTelegramChats({ bot, chat_id: from }, { take: 1 }),
            telegram.listTelegramChats(
                { bot, chat_id: to },
                { select: ['id'], take: 1 },
            ),
        ]);
        if (!chat || taken) {
            return new StepResponse<MovedChat | null, null>(null, null);
        }
        const { chat_id, id, label, topics } = chat;
        await telegram.updateTelegramChats({ chat_id: to, id, topics: null });
        return new StepResponse<
            MovedChat | null,
            Pick<typeof chat, 'chat_id' | 'id' | 'topics'>
        >({ id, label }, { chat_id, id, topics });
    },
    async (earlier, { container }) => {
        if (earlier) {
            await container
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .updateTelegramChats(earlier);
        }
    },
);

const forgetNumbers = createStep(
    'forget-message-numbers',
    async ({ id }: { id: string }, { container }) => {
        const telegram = container.resolve<TelegramService>(TELEGRAM_MODULE);
        const system = container.resolve<SystemService>(SYSTEM_MODULE);
        const [cards, alerts] = await Promise.all([
            telegram.listTelegramCards(
                { chat_id: id },
                { select: ['id', 'message_id'], take: null },
            ),
            system.listMessages(
                { place: id, service_number: { $ne: null } },
                { select: ['id', 'service_number'], take: null },
            ),
        ]);
        const kept = {
            alerts: alerts.map(({ id: alert, service_number }) => ({
                id: alert,
                service_number,
            })),
            cards: cards.map(({ id: card, message_id }) => ({
                id: card,
                message_id,
            })),
        };
        await telegram.updateTelegramCards(
            kept.cards.map((card) => ({ ...card, message_id: NO_MESSAGE })),
        );
        await system.updateMessages(
            kept.alerts.map((alert) => ({ ...alert, service_number: null })),
        );
        return new StepResponse(undefined, kept);
    },
    async (kept, { container }) => {
        if (kept) {
            await container
                .resolve<TelegramService>(TELEGRAM_MODULE)
                .updateTelegramCards(kept.cards);
            await container
                .resolve<SystemService>(SYSTEM_MODULE)
                .updateMessages(kept.alerts);
        }
    },
);

export const moveChat = createWorkflow(
    'move-chat',
    (input: WorkflowData<MoveChatInput>) => {
        const moved = changeNumber(input);
        when({ moved }, ({ moved }) => moved !== null).then(() => {
            forgetNumbers(
                transform({ moved }, ({ moved }) => ({ id: moved?.id ?? '' })),
            );
            raiseAlert(
                AlertKind.ChatRenumbered,
                transform({ input, moved }, ({ input, moved }) => ({
                    event: input.to,
                    id: moved?.id ?? '',
                    type: 'telegram_chat',
                })),
                transform({ moved }, ({ moved }) => ({
                    chat: moved?.label ?? '',
                })),
            );
        });
        return new WorkflowResponse(moved);
    },
);
