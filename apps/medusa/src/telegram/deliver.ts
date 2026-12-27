import { Notice } from '@minomarkt/emails/chat/texts';
import { InputFile } from 'grammy';

import { SYSTEM_MODULE } from '../modules/system/index.ts';
import type { SystemService } from '../modules/system/service.ts';
import { TELEGRAM_MODULE } from '../modules/telegram/index.ts';
import type { TelegramService } from '../modules/telegram/service.ts';
import { isOwnChat, textScreen } from './answer.ts';
import type { ShopContext } from './context.ts';
import { isRefused } from './faults.ts';
import { type Screen, toMessage } from './screen.ts';
import { rememberShown } from './session-store.ts';

const LONGEST_ALERT = 200;
const NOT_CHANGED = /message is not modified/i;

const answeredFirst = new WeakSet<ShopContext>();
const tapsOnScreens = new WeakMap<ShopContext, boolean>();

export interface FileToSend {
    readonly bytes: Uint8Array;
    readonly isProtected: boolean;
    readonly name: string;
}

function sourceOf({ callbackQuery }: ShopContext) {
    return callbackQuery?.message ?? null;
}

type Source = NonNullable<ReturnType<typeof sourceOf>>;

function ephemeralIdOf(source: Source): number | null {
    return 'ephemeral_message_id' in source
        ? (source.ephemeral_message_id ?? null)
        : null;
}

async function isPosted(
    { shop: { bot, scope } }: ShopContext,
    { chat, message_id }: Source,
): Promise<boolean> {
    const telegram = scope.resolve<TelegramService>(TELEGRAM_MODULE);
    const [row] = await telegram.listTelegramChats(
        { bot, chat_id: String(chat.id) },
        { select: ['id'], take: 1 },
    );
    if (!row) {
        return false;
    }
    const [[card], [alert]] = await Promise.all([
        telegram.listTelegramCards(
            { chat_id: row.id, message_id },
            { select: ['id'], take: 1 },
        ),
        scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages(
                { place: row.id, service_number: String(message_id) },
                { select: ['id'], take: 1 },
            ),
    ]);
    return card !== undefined || alert !== undefined;
}

async function isScreen(
    context: ShopContext,
    source: Source,
): Promise<boolean> {
    const known = tapsOnScreens.get(context);
    if (known !== undefined) {
        return known;
    }
    const found =
        ephemeralIdOf(source) !== null ||
        (isOwnChat(context) && !(await isPosted(context, source)));
    tapsOnScreens.set(context, found);
    return found;
}

export async function isOnScreen(context: ShopContext): Promise<boolean> {
    const source = sourceOf(context);
    return source !== null && isScreen(context, source);
}

async function remember(
    { shop }: ShopContext,
    chat: number,
    messageId: number,
    { isFile, isProtected }: { isFile: boolean; isProtected: boolean },
): Promise<void> {
    if (isProtected) {
        await rememberShown(shop.scope, {
            bot: shop.bot,
            chat: String(chat),
            isFile,
            messageId,
        });
    }
}

async function sendToOwnChat(
    context: ShopContext,
    userId: number,
    screen: Screen,
): Promise<void> {
    const { content, isProtected } = toMessage(screen);
    const { text, ...look } = content;
    const { message_id } = await context.api.sendMessage(userId, text, {
        ...look,
        protect_content: isProtected,
    });
    await remember(context, userId, message_id, {
        isFile: false,
        isProtected,
    });
}

function placeOf({ msg }: ShopContext) {
    return msg?.is_topic_message
        ? { message_thread_id: msg.message_thread_id }
        : {};
}

async function sendInGroup(
    context: ShopContext,
    chat: number,
    userId: number,
    screen: Screen,
): Promise<void> {
    const { content, isProtected } = toMessage(screen);
    const { text, ...look } = content;
    const { callbackQuery } = context;
    await context.api.sendMessage(chat, text, {
        ...look,
        ...placeOf(context),
        ephemeral_message_parameters: {
            receiver_user_id: userId,
            ...(callbackQuery ? { callback_query_id: callbackQuery.id } : {}),
        },
        protect_content: isProtected,
    });
}

async function tellHowToOpen(
    context: ShopContext,
    chat: number,
): Promise<void> {
    await context.api.sendMessage(chat, Notice.OpenOwnChat, placeOf(context));
}

async function sendNew(context: ShopContext, screen: Screen): Promise<void> {
    const { chat, from } = context;
    if (!chat || !from) {
        return;
    }
    if (isOwnChat(context)) {
        await sendToOwnChat(context, from.id, screen);
        return;
    }
    try {
        await sendInGroup(context, chat.id, from.id, screen);
        return;
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
    }
    try {
        await sendToOwnChat(context, from.id, screen);
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
        await tellHowToOpen(context, chat.id);
    }
}

async function removeSource(
    context: ShopContext,
    source: Source,
): Promise<boolean> {
    try {
        await (ephemeralIdOf(source) === null
            ? context.deleteMessage()
            : context.deleteEphemeralMessage());
        return true;
    } catch (error) {
        if (isRefused(error)) {
            return false;
        }
        throw error;
    }
}

async function changeSource(
    context: ShopContext,
    source: Source,
    screen: Screen,
): Promise<boolean> {
    const { content, isProtected } = toMessage(screen);
    const { text, ...look } = content;
    try {
        await (ephemeralIdOf(source) === null
            ? context.editMessageText(text, look)
            : context.editEphemeralMessageText(text, look));
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
        if (!NOT_CHANGED.test(error.description)) {
            return false;
        }
    }
    if (ephemeralIdOf(source) === null) {
        await remember(context, source.chat.id, source.message_id, {
            isFile: false,
            isProtected,
        });
    }
    return true;
}

export async function deliver(
    context: ShopContext,
    screen: Screen,
): Promise<void> {
    const source = sourceOf(context);
    if (source === null || !(await isScreen(context, source))) {
        await sendNew(context, screen);
        return;
    }
    const isSafe =
        !screen.isProtected ||
        ('has_protected_content' in source &&
            source.has_protected_content === true);
    if (isSafe && (await changeSource(context, source, screen))) {
        return;
    }
    await sendNew(context, screen);
    await removeSource(context, source);
}

export async function answerFirst(
    context: ShopContext,
    text: string,
): Promise<void> {
    if (!context.callbackQuery) {
        return;
    }
    answeredFirst.add(context);
    try {
        await context.answerCallbackQuery({ text });
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
    }
}

export async function answerShort(
    context: ShopContext,
    text: string,
): Promise<void> {
    const fitsInAlert =
        context.callbackQuery !== undefined &&
        !answeredFirst.has(context) &&
        text.length <= LONGEST_ALERT;
    await (fitsInAlert
        ? context.answerCallbackQuery({ show_alert: true, text })
        : deliver(context, textScreen(text)));
}

export async function deliverFile(
    context: ShopContext,
    { bytes, isProtected, name }: FileToSend,
): Promise<void> {
    const { from } = context;
    if (!from) {
        return;
    }
    try {
        const { message_id } = await context.api.sendDocument(
            from.id,
            new InputFile(bytes, name),
            { protect_content: isProtected },
        );
        await remember(context, from.id, message_id, {
            isFile: true,
            isProtected,
        });
    } catch (error) {
        if (!isRefused(error)) {
            throw error;
        }
        await answerShort(context, Notice.OpenOwnChat);
        return;
    }
    if (!isOwnChat(context)) {
        await answerShort(context, Notice.FileInOwnChat);
    } else if (!answeredFirst.has(context)) {
        await answerShort(context, Notice.FileSent);
    }
}

export async function closeMessage(context: ShopContext): Promise<void> {
    const source = sourceOf(context);
    if (source === null || !(await isScreen(context, source))) {
        return;
    }
    const isRemoved = await removeSource(context, source);
    if (!isRemoved && ephemeralIdOf(source) === null) {
        await context.editMessageReplyMarkup();
    }
}
