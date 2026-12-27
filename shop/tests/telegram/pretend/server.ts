import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { readAuthority } from '@minomarkt/infra/local/certificate';
import { z } from 'zod';

const LONGEST_TEXT = 4096;
const LONGEST_BUTTON_BYTES = 64;
const SLOW_IN_MS = 3000;
const WAIT_SECONDS = 5;
const TRY_AGAIN_IN_MS = 5000;
const LONGEST_ANSWER_IN_MS = 15_000;
const SECRET_HEADER = 'x-telegram-bot-api-secret-token';
const PAGE = resolve(import.meta.dirname, 'page.html');
const ALLOWED_TAGS = new Set(['a', 'b', 'blockquote', 'code', 'i']);

const PretendMode = {
    Down: 'down',
    Slow: 'slow',
    Up: 'up',
    Wait: 'wait',
} as const;

type PretendMode = (typeof PretendMode)[keyof typeof PretendMode];

export const FORUM_CHAT = '-1000000000001';

export const PEOPLE = [
    { id: 1001, name: 'Eva Eigenaar', startsOpen: true },
    { id: 1002, name: 'Mees Medewerker', startsOpen: true },
    { id: 1003, name: 'Onbekende', startsOpen: false },
] as const;

const Button = z.looseObject({
    callback_data: z.string().optional(),
    text: z.string().min(1),
});

const chatId = z.union([z.number(), z.string()]).transform(String);
const messageId = z.coerce.number().int();
const markup = z.object({
    force_reply: z.literal(true).optional(),
    inline_keyboard: z.array(z.array(Button)).optional(),
    input_field_placeholder: z.string().max(64).optional(),
});

const Payload = {
    answerCallbackQuery: z.object({
        callback_query_id: z.string(),
        text: z.string().max(200).optional(),
    }),
    chat: z.object({ chat_id: chatId }),
    message: z.object({ chat_id: chatId, message_id: messageId }),
    privateMessage: z.object({
        chat_id: chatId,
        ephemeral_message_id: messageId,
    }),
    send: z.object({
        chat_id: chatId,
        disable_notification: z.coerce.boolean().optional(),
        ephemeral_message_parameters: z
            .object({ receiver_user_id: z.number() })
            .optional(),
        message_thread_id: messageId.optional(),
        protect_content: z.coerce.boolean().optional(),
        reply_markup: markup.optional(),
        text: z.string().min(1),
    }),
    topic: z.object({ chat_id: chatId, message_thread_id: messageId }),
    webhook: z.object({ secret_token: z.string(), url: z.url() }),
} as const;

const PageAction = z.discriminatedUnion('action', [
    z.object({ action: z.literal('mode'), mode: z.enum(PretendMode) }),
    z.object({
        action: z.literal('tap'),
        data: z.string(),
        messageId: z.number(),
        userId: z.number(),
    }),
    z.object({
        action: z.literal('type'),
        chatId: z.string(),
        text: z.string().min(1),
        userId: z.number(),
    }),
    z.object({ action: z.literal('removeTopics'), chatId: z.string() }),
    z.object({ action: z.literal('removeBot'), chatId: z.string() }),
    z.object({ action: z.literal('addBot'), chatId: z.string() }),
]);

type PageAction = z.infer<typeof PageAction>;

export interface PretendMessage {
    readonly bot: string;
    readonly buttons: readonly (readonly z.infer<typeof Button>[])[];
    readonly chatId: string;
    readonly file: string | null;
    readonly from: number | null;
    readonly id: number;
    readonly isProtected: boolean;
    readonly isSilent: boolean;
    readonly onlyFor: number | null;
    readonly text: string;
    readonly topic: string | null;
}

interface Topic {
    readonly chatId: string;
    readonly name: string;
}

interface Webhook {
    readonly secret_token: string;
    readonly url: string;
}

interface WaitingUpdate {
    readonly body: object;
    readonly bot: string;
}

class Refusal extends Error {
    constructor(
        readonly status: number,
        message: string,
        readonly parameters: object = {},
    ) {
        super(message);
    }
}

function badRequest(message: string): Refusal {
    return new Refusal(400, `Bad Request: ${message}`);
}

function read<Schema extends z.ZodType>(
    schema: Schema,
    payload: unknown,
): z.output<Schema> {
    const result = schema.safeParse(payload);
    if (!result.success) {
        throw badRequest(
            `${result.error.issues[0]?.path.join('.')} is not valid`,
        );
    }
    return result.data;
}

export function checkText(html: string): void {
    const open: string[] = [];
    for (const [, slash, tag = ''] of html.matchAll(/<(\/?)([a-z-]+)[^>]*>/g)) {
        if (!ALLOWED_TAGS.has(tag) || (slash && open.pop() !== tag)) {
            throw badRequest("can't parse entities");
        }
        if (!slash) {
            open.push(tag);
        }
    }
    if (open.length > 0) {
        throw badRequest("can't parse entities");
    }
    const visible = html
        .replaceAll(/<[^>]+>/g, '')
        .replaceAll(/&(?:amp|gt|lt|quot);/g, '.');
    if (visible.length > LONGEST_TEXT) {
        throw badRequest('message is too long');
    }
}

function checkButtons(buttons: PretendMessage['buttons']): void {
    for (const { callback_data: data } of buttons.flat()) {
        if (
            data !== undefined &&
            Buffer.byteLength(data) > LONGEST_BUTTON_BYTES
        ) {
            throw badRequest('BUTTON_DATA_INVALID');
        }
    }
}

function parseField(value: string): unknown {
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
}

async function readPayload(request: Request): Promise<unknown> {
    const type = request.headers.get('content-type') ?? '';
    if (type.includes('application/json')) {
        return request.json();
    }
    if (!type.includes('multipart/form-data')) {
        return {};
    }
    const form = await request.formData();
    const fields = [...form.keys()].map(
        (name) => [name, form.get(name)] as const,
    );
    const entries = fields.map(([name, value]) => [
        name,
        typeof value === 'string' ? parseField(value) : value,
    ]);
    const file = fields
        .map(([, value]) => value)
        .find((value) => value !== null && typeof value !== 'string');
    return {
        ...Object.fromEntries(entries),
        text: file ? `📎 ${file.name}` : '',
        file: file?.name ?? null,
    };
}

export class PretendTelegram {
    readonly messages = new Map<number, PretendMessage>();
    readonly notices: { readonly text: string; readonly userId: number }[] = [];
    readonly commands = new Map<string, unknown>();
    mode: PretendMode = PretendMode.Up;

    private readonly leftChats = new Set<string>();
    private readonly openChats = new Set<number>(
        PEOPLE.filter(({ startsOpen }) => startsOpen).map(({ id }) => id),
    );
    private readonly taps = new Map<string, number>();
    private readonly topics = new Map<number, Topic>();
    private readonly waiting: WaitingUpdate[] = [];
    private readonly webhooks = new Map<string, Webhook>();
    private number = Math.floor(Date.now() / 1000);
    private updateNumber = this.number;

    async call(
        bot: string,
        method: string,
        payload: unknown,
    ): Promise<unknown> {
        if (this.mode === PretendMode.Down) {
            throw new Refusal(502, 'Bad Gateway');
        }
        if (this.mode === PretendMode.Wait) {
            throw new Refusal(429, 'Too Many Requests: retry later', {
                retry_after: WAIT_SECONDS,
            });
        }
        if (this.mode === PretendMode.Slow) {
            await wait(SLOW_IN_MS);
        }
        return this.answer(bot, method, payload);
    }

    async act(action: PageAction): Promise<void> {
        switch (action.action) {
            case 'mode': {
                this.mode = action.mode;
                return;
            }
            case 'removeTopics': {
                for (const [id, { chatId: chat }] of this.topics) {
                    if (chat === action.chatId) {
                        this.topics.delete(id);
                    }
                }
                return;
            }
            case 'removeBot': {
                this.leftChats.add(action.chatId);
                this.changeMembership(action.chatId, 'member', 'kicked');
                break;
            }
            case 'addBot': {
                this.leftChats.delete(action.chatId);
                this.changeMembership(action.chatId, 'left', 'administrator');
                break;
            }
            case 'tap': {
                this.tap(action);
                break;
            }
            case 'type': {
                this.type(action);
                break;
            }
        }
        await this.sendWaiting();
    }

    async sendWaiting(): Promise<void> {
        for (const update of this.waiting.splice(0)) {
            if (!(await this.post(update))) {
                this.waiting.push(update);
            }
        }
    }

    state() {
        const known = [...this.messages.values()].map(
            ({ chatId: chat }) => chat,
        );
        return {
            chats: [
                ...new Set([
                    FORUM_CHAT,
                    ...PEOPLE.map(({ id }) => String(id)),
                    ...known,
                ]),
            ],
            commands: Object.fromEntries(this.commands),
            messages: [...this.messages.values()],
            mode: this.mode,
            notices: this.notices.slice(-5),
            people: PEOPLE,
            waiting: this.waiting.length,
        };
    }

    private next(): number {
        this.number += 1;
        return this.number;
    }

    private message(id: number): PretendMessage {
        const message = this.messages.get(id);
        if (message === undefined) {
            throw badRequest('message to edit not found');
        }
        return message;
    }

    private toTelegram(message: PretendMessage): object {
        const {
            buttons,
            chatId: chat,
            id,
            isProtected,
            onlyFor,
            text,
        } = message;
        return {
            chat: this.chat(chat),
            date: Math.floor(Date.now() / 1000),
            message_id: id,
            text,
            ...(buttons.length === 0
                ? {}
                : { reply_markup: { inline_keyboard: buttons } }),
            ...(isProtected ? { has_protected_content: true } : {}),
            ...(onlyFor === null
                ? {}
                : {
                      ephemeral_message_id: id,
                      receiver_user: this.person(onlyFor),
                  }),
        };
    }

    private person(id: number): object {
        const name = PEOPLE.find((person) => person.id === id)?.name;
        return { first_name: name ?? 'Onbekend', id, is_bot: false };
    }

    private chat(id: string): object {
        return id.startsWith('-')
            ? {
                  id: Number(id),
                  is_forum: id === FORUM_CHAT ? true : undefined,
                  title: `Groep ${id}`,
                  type: 'supergroup',
              }
            : { ...this.person(Number(id)), type: 'private' };
    }

    private requireOpen(chat: string): void {
        if (this.leftChats.has(chat)) {
            throw new Refusal(
                403,
                'Forbidden: bot was kicked from the supergroup chat',
            );
        }
        if (!chat.startsWith('-') && !this.openChats.has(Number(chat))) {
            throw new Refusal(
                403,
                "Forbidden: bot can't initiate conversation with a user",
            );
        }
    }

    private topicName(id: number | undefined): string | null {
        if (id === undefined) {
            return null;
        }
        const topic = this.topics.get(id);
        if (topic === undefined) {
            throw badRequest('message thread not found');
        }
        return topic.name;
    }

    private send(bot: string, payload: unknown): object {
        const {
            chat_id,
            disable_notification,
            ephemeral_message_parameters,
            message_thread_id,
            protect_content,
            reply_markup,
            text,
        } = read(Payload.send, payload);
        this.requireOpen(chat_id);
        checkText(text);
        const buttons = reply_markup?.inline_keyboard ?? [];
        checkButtons(buttons);
        const { data } = z.object({ file: z.string() }).safeParse(payload);
        const message: PretendMessage = {
            bot,
            buttons,
            chatId: chat_id,
            file: data?.file ?? null,
            from: null,
            id: this.next(),
            isProtected: protect_content ?? false,
            isSilent: disable_notification ?? false,
            onlyFor: ephemeral_message_parameters?.receiver_user_id ?? null,
            text,
            topic: this.topicName(message_thread_id),
        };
        this.messages.set(message.id, message);
        return this.toTelegram(message);
    }

    private edit(id: number, payload: unknown): object {
        const earlier = this.message(id);
        const { reply_markup, text } = read(
            Payload.send.pick({ reply_markup: true }).extend({
                text: z.string().min(1).default(earlier.text),
            }),
            payload,
        );
        checkText(text);
        const buttons = reply_markup?.inline_keyboard ?? [];
        checkButtons(buttons);
        if (
            earlier.text === text &&
            JSON.stringify(earlier.buttons) === JSON.stringify(buttons)
        ) {
            throw badRequest('message is not modified');
        }
        const changed = { ...earlier, buttons, text };
        this.messages.set(id, changed);
        return this.toTelegram(changed);
    }

    private remove(id: number): true {
        this.message(id);
        this.messages.delete(id);
        return true;
    }

    private replaceFile(payload: unknown): object {
        const { message_id } = read(Payload.message, payload);
        const { media } = read(
            z.object({ media: z.object({ caption: z.string().optional() }) }),
            payload,
        );
        const changed = {
            ...this.message(message_id),
            file: 'verwijderd.txt',
            text: media.caption ?? '📎 verwijderd.txt',
        };
        this.messages.set(message_id, changed);
        return this.toTelegram(changed);
    }

    private makeTopic(payload: unknown): object {
        const { chat_id, name } = read(
            Payload.chat.extend({ name: z.string().min(1).max(128) }),
            payload,
        );
        if (chat_id !== FORUM_CHAT) {
            throw badRequest('the chat is not a forum');
        }
        const id = this.next();
        this.topics.set(id, { chatId: chat_id, name });
        return { message_thread_id: id, name };
    }

    private answerTap(payload: unknown): true {
        const { callback_query_id, text } = read(
            Payload.answerCallbackQuery,
            payload,
        );
        const userId = this.taps.get(callback_query_id);
        if (userId === undefined) {
            throw badRequest('query is too old');
        }
        this.taps.delete(callback_query_id);
        if (text) {
            this.notices.push({ text, userId });
        }
        return true;
    }

    private answer(bot: string, method: string, payload: unknown): unknown {
        switch (method) {
            case 'getMe': {
                return {
                    first_name: 'Nep-Mino',
                    id: Number(bot),
                    is_bot: true,
                    username: 'nep_mino_bot',
                };
            }
            case 'setWebhook': {
                this.webhooks.set(bot, read(Payload.webhook, payload));
                return true;
            }
            case 'getWebhookInfo': {
                return {
                    has_custom_certificate: false,
                    pending_update_count: this.waiting.length,
                    url: this.webhooks.get(bot)?.url ?? '',
                };
            }
            case 'setMyCommands':
            case 'deleteMyCommands': {
                const { commands = [], scope } = read(
                    z.object({
                        commands: z.array(z.unknown()).optional(),
                        scope: z.unknown().optional(),
                    }),
                    payload,
                );
                this.commands.set(JSON.stringify(scope ?? 'all'), commands);
                return true;
            }
            case 'setChatMenuButton': {
                return true;
            }
            case 'getChat': {
                return this.chat(read(Payload.chat, payload).chat_id);
            }
            case 'getChatMember': {
                return { can_manage_topics: true, status: 'administrator' };
            }
            case 'createForumTopic': {
                return this.makeTopic(payload);
            }
            case 'editForumTopic': {
                this.topicName(read(Payload.topic, payload).message_thread_id);
                return true;
            }
            case 'sendMessage':
            case 'sendDocument': {
                return this.send(bot, payload);
            }
            case 'editMessageText':
            case 'editMessageReplyMarkup': {
                return this.edit(
                    read(Payload.message, payload).message_id,
                    payload,
                );
            }
            case 'editEphemeralMessageText': {
                this.edit(
                    read(Payload.privateMessage, payload).ephemeral_message_id,
                    payload,
                );
                return true;
            }
            case 'editMessageMedia': {
                return this.replaceFile(payload);
            }
            case 'deleteMessage': {
                return this.remove(read(Payload.message, payload).message_id);
            }
            case 'deleteEphemeralMessage': {
                return this.remove(
                    read(Payload.privateMessage, payload).ephemeral_message_id,
                );
            }
            case 'answerCallbackQuery': {
                return this.answerTap(payload);
            }
            default: {
                throw new Refusal(404, `Not Found: ${method}`);
            }
        }
    }

    private changeMembership(chat: string, before: string, now: string): void {
        const member = (status: string) => ({
            status,
            ...(status === 'administrator' && { can_manage_topics: true }),
        });
        for (const bot of this.webhooks.keys()) {
            this.waiting.push({
                body: {
                    my_chat_member: {
                        chat: this.chat(chat),
                        date: Math.floor(Date.now() / 1000),
                        from: this.person(PEOPLE[0].id),
                        new_chat_member: member(now),
                        old_chat_member: member(before),
                    },
                },
                bot,
            });
        }
    }

    private tap({
        data,
        messageId: id,
        userId,
    }: Extract<PageAction, { action: 'tap' }>): void {
        const message = this.message(id);
        const tapId = `tap_${this.next()}`;
        this.taps.set(tapId, userId);
        this.waiting.push({
            body: {
                callback_query: {
                    chat_instance: message.chatId,
                    data,
                    from: this.person(userId),
                    id: tapId,
                    message: this.toTelegram(message),
                },
            },
            bot: message.bot,
        });
    }

    private type({
        chatId: chat,
        text,
        userId,
    }: Extract<PageAction, { action: 'type' }>): void {
        if (chat === String(userId)) {
            this.openChats.add(userId);
        }
        const [command] = /^\/\S+/.exec(text) ?? [];
        for (const bot of this.webhooks.keys()) {
            const id = this.next();
            this.messages.set(id, {
                bot,
                buttons: [],
                chatId: chat,
                file: null,
                from: userId,
                id,
                isProtected: false,
                isSilent: false,
                onlyFor: null,
                text: Bun.escapeHTML(text),
                topic: null,
            });
            this.waiting.push({
                body: {
                    message: {
                        chat: this.chat(chat),
                        date: Math.floor(Date.now() / 1000),
                        entities: command
                            ? [
                                  {
                                      length: command.length,
                                      offset: 0,
                                      type: 'bot_command',
                                  },
                              ]
                            : [],
                        from: this.person(userId),
                        message_id: id,
                        text,
                    },
                },
                bot,
            });
        }
    }

    private async post({ body, bot }: WaitingUpdate): Promise<boolean> {
        const webhook = this.webhooks.get(bot);
        if (webhook === undefined) {
            return false;
        }
        this.updateNumber += 1;
        try {
            const response = await fetch(webhook.url, {
                body: JSON.stringify({ ...body, update_id: this.updateNumber }),
                headers: {
                    'content-type': 'application/json',
                    [SECRET_HEADER]: webhook.secret_token,
                },
                method: 'POST',
                redirect: 'manual',
                signal: AbortSignal.timeout(LONGEST_ANSWER_IN_MS),
                ...(webhook.url.startsWith('https:') && {
                    tls: { ca: await readAuthority() },
                }),
            });
            return response.ok;
        } catch {
            return false;
        }
    }
}

async function reply(work: () => Promise<unknown>): Promise<Response> {
    try {
        return Response.json({ ok: true, result: await work() });
    } catch (error) {
        if (!(error instanceof Refusal)) {
            throw error;
        }
        return Response.json(
            {
                description: error.message,
                error_code: error.status,
                ok: false,
                parameters: error.parameters,
            },
            { status: error.status },
        );
    }
}

export function startTelegram({ port }: { readonly port: number }) {
    const telegram = new PretendTelegram();
    const server = Bun.serve({
        fetch: (request) => {
            const [, bot, method] =
                /^\/bot(\d+):[\w-]+\/(\w+)$/.exec(
                    new URL(request.url).pathname,
                ) ?? [];
            return bot && method
                ? reply(async () =>
                      telegram.call(bot, method, await readPayload(request)),
                  )
                : new Response(null, { status: 404 });
        },
        hostname: '127.0.0.1',
        port,
        routes: {
            '/': () => new Response(Bun.file(PAGE)),
            '/state': {
                GET: () => Response.json(telegram.state()),
                POST: (request) =>
                    reply(async () => {
                        await telegram.act(
                            read(PageAction, await request.json()),
                        );
                        return telegram.state();
                    }),
            },
        },
    });
    const timer = setInterval(() => {
        void telegram.sendWaiting();
    }, TRY_AGAIN_IN_MS);
    return {
        address: `http://localhost:${server.port}`,
        stop: async () => {
            clearInterval(timer);
            await server.stop(true);
        },
        telegram,
    };
}

if (import.meta.main) {
    const { TELEGRAM_PORT } = z
        .object({ TELEGRAM_PORT: z.coerce.number().int().positive() })
        .parse(process.env);
    startTelegram({ port: TELEGRAM_PORT });
}
