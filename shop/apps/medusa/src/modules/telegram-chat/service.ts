import { autoRetry } from '@grammyjs/auto-retry';
import { container } from '@medusajs/framework';
import type {
    ProviderSendNotificationDTO,
    ProviderSendNotificationResultsDTO,
} from '@medusajs/framework/types';
import { AbstractNotificationProviderService } from '@medusajs/framework/utils';
import { ChatButtonStyle } from '@minomarkt/emails/define';
import { OutsideService, readMode, ShopMode } from '@minomarkt/shared/mode';
import { BotKey, botKeyName } from '@minomarkt/shared/settings/telegram';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { Api, GrammyError, InlineKeyboard } from 'grammy';
import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import { keepMessage } from '../../lib/kept-message.ts';
import {
    faultNamed,
    requireKey,
    requireLeave,
    SendDetails,
    SendFaultName,
    throwSendFault,
    type WrittenFault,
} from '../../lib/sending.ts';

const LONGEST_ANSWER_SECONDS = 10;
const LONGEST_WAIT_SECONDS = 20;
const TRIES_AGAIN = 1;
const TARGETS = 3;
const TOPIC_IS_GONE = /thread not found/i;
const CHAT_IS_CLOSED =
    /chat not found|not enough rights|have no rights|chat_write_forbidden/i;

const buttonLook = {
    style: z.enum(ChatButtonStyle).optional(),
    text: z.string().min(1),
};

const Button = z.union([
    z.object({ ...buttonLook, url: z.string().min(1) }),
    z.object({ ...buttonLook, data: z.string().min(1) }),
]);

type Button = z.infer<typeof Button>;

export const ChatContent = z.object({
    buttons: z.array(z.array(Button)),
    text: z.string().min(1),
});

export type ChatContent = z.infer<typeof ChatContent>;

export const ChatDetails = SendDetails.extend({
    bot: z.string().min(1),
    isProtected: z.boolean(),
    isSilent: z.boolean(),
    topic: z.number().int().positive().nullable(),
});

export type ChatDetails = z.infer<typeof ChatDetails>;

const ChatNotification = z.object({
    content: ChatContent,
    provider_data: ChatDetails,
    template: z.string().min(1),
    to: z.string().min(1),
});

interface Target {
    readonly chat: string;
    readonly topic: number | null;
}

function openChat(token: string, apiRoot: string | undefined): Api {
    const api = new Api(token, {
        timeoutSeconds: LONGEST_ANSWER_SECONDS,
        ...(apiRoot === undefined ? {} : { apiRoot }),
    });
    api.config.use(
        autoRetry({
            maxDelaySeconds: LONGEST_WAIT_SECONDS,
            maxRetryAttempts: TRIES_AGAIN,
            rethrowHttpErrors: true,
            rethrowInternalServerErrors: true,
        }),
    );
    return api;
}

function keyboardOf({ buttons }: ChatContent): InlineKeyboard | undefined {
    return buttons.length === 0
        ? undefined
        : InlineKeyboard.from(
              buttons.map((row) =>
                  row.map(({ style, text, ...action }) =>
                      'url' in action
                          ? { style, text, url: action.url }
                          : { callback_data: action.data, style, text },
                  ),
              ),
          );
}

function pretendTelegram(): string | undefined {
    return readMode() === ShopMode.Local
        ? readEnvironment().TELEGRAM_API_ROOT
        : undefined;
}

function requireChat(chat: string): void {
    if (pretendTelegram() === undefined) {
        requireLeave(OutsideService.Telegram, chat);
    }
}

function addressOf(button: Button): string {
    return 'url' in button ? button.url : button.data;
}

async function post(
    api: Api,
    { chat, topic }: Target,
    content: ChatContent,
    { isProtected, isSilent }: ChatDetails,
): Promise<string> {
    const { message_id } = await api.sendMessage(chat, content.text, {
        disable_notification: isSilent,
        link_preview_options: { is_disabled: true },
        message_thread_id: topic ?? undefined,
        parse_mode: 'HTML',
        protect_content: isProtected,
        reply_markup: keyboardOf(content),
    });
    return String(message_id);
}

function nextTarget(error: unknown, { chat, topic }: Target): Target | null {
    if (!(error instanceof GrammyError)) {
        return null;
    }
    const { migrate_to_chat_id: newChat } = error.parameters;
    if (newChat !== undefined && String(newChat) !== chat) {
        return { chat: String(newChat), topic };
    }
    return topic !== null && TOPIC_IS_GONE.test(error.description)
        ? { chat, topic: null }
        : null;
}

function chatFault(error: unknown): WrittenFault {
    if (!(error instanceof GrammyError)) {
        return faultNamed(SendFaultName.NoAnswer);
    }
    const { description, error_code: status, parameters } = error;
    if (status === 401 || status === 404) {
        return faultNamed(SendFaultName.KeyRefused, { status });
    }
    if (status === 403 || CHAT_IS_CLOSED.test(description)) {
        return faultNamed(SendFaultName.ReceiverBlocked, { status });
    }
    if (status === 429) {
        return faultNamed(SendFaultName.TooMany, {
            status,
            waitSeconds: parameters.retry_after ?? null,
        });
    }
    return faultNamed(
        status >= 500 ? SendFaultName.NoAnswer : SendFaultName.Rejected,
        { status },
    );
}

async function deliver(
    api: Api,
    chat: string,
    content: ChatContent,
    details: ChatDetails,
): Promise<string | WrittenFault> {
    let target: Target = { chat, topic: details.topic };
    let fault = faultNamed(SendFaultName.NoAnswer);
    for (let turn = 1; turn <= TARGETS; turn += 1) {
        try {
            return await post(api, target, content, details);
        } catch (error) {
            fault = chatFault(error);
            const next = nextTarget(error, target);
            if (next === null) {
                break;
            }
            requireChat(next.chat);
            target = next;
        }
    }
    return fault;
}

async function noteChat(
    bot: string,
    chat: string,
    isBlocked: boolean,
): Promise<void> {
    try {
        const input = { bot, chat };
        if (isBlocked) {
            const { reportBlockedChat } = await import(
                '../../workflows/messages/report-blocked-chat.ts'
            );
            await reportBlockedChat(container).run({ input });
        } else {
            const { clearBlockedChat } = await import(
                '../../workflows/messages/clear-blocked-chat.ts'
            );
            await clearBlockedChat(container).run({ input });
        }
    } catch (cause) {
        captureException(
            new Error('The state of a chat was not noted', { cause }),
            { tags: { bot } },
        );
    }
}

export class TelegramChatService extends AbstractNotificationProviderService {
    static identifier = 'telegram-chat';

    async send(
        notification: ProviderSendNotificationDTO,
    ): Promise<ProviderSendNotificationResultsDTO> {
        const {
            content,
            provider_data: details,
            template,
            to,
        } = ChatNotification.parse(notification);
        if (readMode() === ShopMode.Local) {
            await keepMessage(details.message, {
                buttons: content.buttons.flat().map((button) => ({
                    address: addressOf(button),
                    text: button.text,
                })),
                channel: MessageChannel.Telegram,
                html: null,
                kind: template,
                receiver: to,
                subject: '',
                text: content.text,
            });
            if (pretendTelegram() === undefined) {
                return {};
            }
        }
        requireChat(to);
        const token = await requireKey(
            SettingGroup.Telegram,
            botKeyName(details.bot, BotKey.Token),
        );
        const result = await deliver(
            openChat(token, pretendTelegram()),
            to,
            content,
            details,
        );
        if (typeof result === 'string') {
            await noteChat(details.bot, to, false);
            return { id: result };
        }
        if (result.name === SendFaultName.ReceiverBlocked) {
            await noteChat(details.bot, to, true);
        }
        return throwSendFault(result);
    }
}
