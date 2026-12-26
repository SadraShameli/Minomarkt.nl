import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { HistoryKind } from '@minomarkt/shared/values/order';
import { type Api, GrammyError } from 'grammy';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { topicsOf } from '../../modules/telegram/topics.ts';
import {
    type CardMark,
    eventOf,
    markOf,
    messageOfCard,
    readMark,
    writeMark,
} from '../../telegram/card.ts';
import { connectBot } from '../../telegram/connection.ts';
import { isRefused, reportFault } from '../../telegram/faults.ts';
import type { ScreenMessage } from '../../telegram/screen.ts';
import { clearBlockedChat } from '../messages/clear-blocked-chat.ts';
import { type OpenChat, readOpenChats } from '../messages/open-chats.ts';
import { reportBlockedChat } from '../messages/report-blocked-chat.ts';
import { readOrder } from '../staff-orders/read/read-order.ts';
import { moveChat } from './move-chat.ts';

const FORBIDDEN = 403;
const TOPIC_IS_GONE = /thread not found/i;
const NOT_CHANGED = /message is not modified/i;
const CHAT_IS_CLOSED =
    /chat not found|not enough rights|have no rights|chat_write_forbidden/i;

export interface SyncCardInput {
    readonly orderId: string;
}

const CardOutcome = {
    Changed: 'changed',
    Gone: 'gone',
    NotWanted: 'not_wanted',
    Posted: 'posted',
    Same: 'same',
} as const;

type CardOutcome = (typeof CardOutcome)[keyof typeof CardOutcome];

function telegramOf(scope: MedusaContainer): TelegramService {
    return scope.resolve<TelegramService>(TELEGRAM_MODULE);
}

export function shouldHaveCard(
    { history }: Pick<OrderForStaff, 'history'>,
    { created_at, events }: Pick<OpenChat, 'created_at' | 'events'>,
): boolean {
    return history.some((entry) => {
        if (entry.kind !== HistoryKind.State) {
            return false;
        }
        const event = eventOf(entry.to);
        return (
            event !== null &&
            events.includes(event) &&
            new Date(entry.at) >= created_at
        );
    });
}

async function post(
    api: Api,
    chat: OpenChat,
    { content, isProtected }: ScreenMessage,
): Promise<number> {
    const { text, ...look } = content;
    const topic = topicsOf(chat.topics)[ChatTopic.Orders];
    const send = (thread: number | undefined) =>
        api.sendMessage(chat.chat_id, text, {
            ...look,
            disable_notification: chat.silent,
            message_thread_id: thread,
            protect_content: isProtected,
        });
    try {
        return (await send(topic)).message_id;
    } catch (error) {
        if (
            topic === undefined ||
            !isRefused(error) ||
            !TOPIC_IS_GONE.test(error.description)
        ) {
            throw error;
        }
        return (await send(undefined)).message_id;
    }
}

async function change(
    api: Api,
    chat: OpenChat,
    messageId: number,
    { content }: ScreenMessage,
): Promise<boolean> {
    const { text, ...look } = content;
    try {
        await api.editMessageText(chat.chat_id, messageId, text, look);
        return true;
    } catch (error) {
        if (
            !isRefused(error) ||
            error.error_code === FORBIDDEN ||
            CHAT_IS_CLOSED.test(error.description) ||
            newNumberOf(error) !== null
        ) {
            throw error;
        }
        return NOT_CHANGED.test(error.description);
    }
}

async function postNew(
    scope: MedusaContainer,
    api: Api,
    chat: OpenChat,
    orderId: string,
    message: ScreenMessage,
    mark: CardMark,
    earlierId: string | null,
): Promise<CardOutcome> {
    const messageId = await post(api, chat, message);
    const card = { fingerprint: writeMark(mark), message_id: messageId };
    await (earlierId === null
        ? telegramOf(scope).createTelegramCards({
              ...card,
              chat_id: chat.id,
              order_id: orderId,
          })
        : telegramOf(scope).updateTelegramCards({ ...card, id: earlierId }));
    return CardOutcome.Posted;
}

async function syncOne(
    scope: MedusaContainer,
    api: Api,
    chat: OpenChat,
    orderId: string,
): Promise<CardOutcome> {
    const telegram = telegramOf(scope);
    const order = await readOrder(scope, orderId);
    const message = messageOfCard(order, new Date());
    const mark = markOf(order.state, message);
    const [card] = await telegram.listTelegramCards(
        { chat_id: chat.id, order_id: orderId },
        { take: 1 },
    );
    if (!card) {
        return shouldHaveCard(order, chat)
            ? postNew(scope, api, chat, orderId, message, mark, null)
            : CardOutcome.NotWanted;
    }
    if (card.fingerprint === writeMark(mark)) {
        return CardOutcome.Same;
    }
    if (await change(api, chat, card.message_id, message)) {
        await telegram.updateTelegramCards({
            fingerprint: writeMark(mark),
            id: card.id,
        });
        return CardOutcome.Changed;
    }
    const event = eventOf(order.state);
    const isNewState = readMark(card.fingerprint)?.state !== order.state;
    if (isNewState && event !== null && chat.events.includes(event)) {
        return postNew(scope, api, chat, orderId, message, mark, card.id);
    }
    await telegram.updateTelegramCards({
        fingerprint: writeMark(mark),
        id: card.id,
    });
    return CardOutcome.Gone;
}

function isClosedChat(error: unknown): boolean {
    return (
        error instanceof GrammyError &&
        (error.error_code === FORBIDDEN ||
            CHAT_IS_CLOSED.test(error.description))
    );
}

function newNumberOf(error: unknown): string | null {
    const number =
        error instanceof GrammyError
            ? error.parameters.migrate_to_chat_id
            : undefined;
    return number === undefined ? null : String(number);
}

async function syncInChat(
    scope: MedusaContainer,
    chat: OpenChat,
    orderId: string,
): Promise<boolean> {
    const input = { bot: chat.bot, chat: chat.chat_id };
    try {
        const connection = await connectBot(chat.bot);
        if (connection === null) {
            return false;
        }
        const outcome = await underSmallLock(
            scope,
            SmallLock.card(orderId, chat.id),
            () => syncOne(scope, connection.api, chat, orderId),
        );
        if (outcome === CardOutcome.Posted && chat.last_fault !== null) {
            await clearBlockedChat(scope).run({ input });
        }
        return true;
    } catch (error) {
        const newNumber = newNumberOf(error);
        if (newNumber !== null) {
            await moveChat(scope).run({
                input: { bot: chat.bot, from: chat.chat_id, to: newNumber },
            });
            return false;
        }
        if (isClosedChat(error)) {
            await reportBlockedChat(scope).run({ input });
            return true;
        }
        reportFault(error, chat.bot);
        return false;
    }
}

export async function syncCards(
    scope: MedusaContainer,
    orderId: string,
): Promise<number> {
    let failed = 0;
    for (const chat of await readOpenChats(scope)) {
        failed += (await syncInChat(scope, chat, orderId)) ? 0 : 1;
    }
    return failed;
}

const syncCardStep = createStep(
    'sync-card',
    async ({ orderId }: SyncCardInput, { container }) => {
        const failed = await syncCards(container, orderId);
        if (failed > 0) {
            throw new Error(`The card is behind in ${failed} chats`);
        }
        return new StepResponse({ orderId });
    },
);

export const syncCard = createWorkflow(
    'sync-card',
    (input: WorkflowData<SyncCardInput>) =>
        new WorkflowResponse(syncCardStep(input)),
);
