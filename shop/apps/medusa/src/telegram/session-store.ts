import { randomBytes } from 'node:crypto';

import type {
    ConversationData,
    ConversationKeyStorage,
    VersionedState,
} from '@grammyjs/conversations';
import type { MedusaContainer } from '@medusajs/framework/types';
import type { Context } from 'grammy';
import { z } from 'zod';

import { TELEGRAM_MODULE } from '../modules/telegram/index.ts';
import type { TelegramService } from '../modules/telegram/service.ts';

const MINUTE_IN_MS = 60_000;
const DAY_IN_MS = 24 * 60 * MINUTE_IN_MS;

export const FORM_WORKS_FOR_IN_MS = 15 * MINUTE_IN_MS;
export const FORMS_VERSION = 1;

const ARGUMENT_WORKS_FOR_IN_MS = 7 * DAY_IN_MS;
const PERSONAL_SCREEN_STAYS_IN_MS = 90 * DAY_IN_MS;
const ARGUMENT_BYTES = 9;
const ARGUMENT_MARK = '~';

export const KeyStart = {
    Argument: 'arg:',
    Form: 'form:',
    Shown: 'shown:',
} as const;

const Argument = z.object({ value: z.string() });

const ShownMessage = z.object({
    bot: z.string(),
    chat: z.string(),
    isFile: z.boolean(),
    messageId: z.number().int(),
});

export type ShownMessage = z.infer<typeof ShownMessage>;

type FormState = VersionedState<ConversationData>;

const FormState = z.custom<FormState>(
    (value) =>
        z
            .object({
                state: z.record(z.string(), z.unknown()),
                version: z.tuple([
                    z.number(),
                    z.union([z.number(), z.string()]),
                ]),
            })
            .safeParse(value).success,
);

function serviceOf(scope: MedusaContainer): TelegramService {
    return scope.resolve<TelegramService>(TELEGRAM_MODULE);
}

async function read(
    scope: MedusaContainer,
    key: string,
): Promise<unknown> {
    const [row] = await serviceOf(scope).listTelegramSessions(
        { expires_at: { $gt: new Date() }, key },
        { select: ['id', 'content'], take: 1 },
    );
    return row?.content ?? null;
}

async function write(
    scope: MedusaContainer,
    key: string,
    content: object,
    worksForInMs: number,
): Promise<void> {
    const service = serviceOf(scope);
    const row = {
        content: { ...content },
        expires_at: new Date(Date.now() + worksForInMs),
    };
    const [earlier] = await service.listTelegramSessions(
        { key },
        { select: ['id'], take: 1 },
    );
    if (earlier) {
        await service.updateTelegramSessions({ id: earlier.id, ...row });
    } else {
        await service.createTelegramSessions({ key, ...row });
    }
}

async function remove(scope: MedusaContainer, key: string): Promise<void> {
    await serviceOf(scope).deleteTelegramSessions({ key });
}

export function keyOfForm(
    { from }: Pick<Context, 'from'>,
    bot: string,
): string | undefined {
    return from ? `${bot}:${from.id}` : undefined;
}

export function formStorage<C extends Context>(
    scope: MedusaContainer,
    bot: string,
): ConversationKeyStorage<C, ConversationData> {
    return {
        adapter: {
            delete: (key) => remove(scope, key),
            read: async (key) => {
                const content = await read(scope, key);
                return content === null ? undefined : FormState.parse(content);
            },
            write: (key, state) =>
                write(scope, key, state, FORM_WORKS_FOR_IN_MS),
        },
        getStorageKey: (context) => keyOfForm(context, bot),
        prefix: KeyStart.Form,
        type: 'key',
        version: FORMS_VERSION,
    };
}

export async function removeOldForm(
    scope: MedusaContainer,
    bot: string,
    context: Pick<Context, 'from'>,
): Promise<boolean> {
    const key = `${KeyStart.Form}${keyOfForm(context, bot)}`;
    const content = await read(scope, key);
    if (content === null) {
        return false;
    }
    const [, version] = FormState.parse(content).version;
    if (version === FORMS_VERSION) {
        return false;
    }
    await remove(scope, key);
    return true;
}

function newArgument(value: string) {
    const code = randomBytes(ARGUMENT_BYTES).toString('base64url');
    return {
        row: {
            content: { value },
            expires_at: new Date(Date.now() + ARGUMENT_WORKS_FOR_IN_MS),
            key: `${KeyStart.Argument}${code}`,
        },
        subject: `${ARGUMENT_MARK}${code}`,
    };
}

export async function saveArgument(
    scope: MedusaContainer,
    value: string,
): Promise<string> {
    const { row, subject } = newArgument(value);
    await serviceOf(scope).createTelegramSessions(row);
    return subject;
}

export async function saveArguments(
    scope: MedusaContainer,
    values: readonly string[],
): Promise<string[]> {
    const made = values.map(newArgument);
    await serviceOf(scope).createTelegramSessions(made.map(({ row }) => row));
    return made.map(({ subject }) => subject);
}

export async function readArgument(
    scope: MedusaContainer,
    subject: string,
): Promise<string | null> {
    if (!subject.startsWith(ARGUMENT_MARK)) {
        return subject;
    }
    const code = subject.slice(ARGUMENT_MARK.length);
    const content = await read(scope, `${KeyStart.Argument}${code}`);
    return content === null ? null : Argument.parse(content).value;
}

export async function rememberShown(
    scope: MedusaContainer,
    message: ShownMessage,
): Promise<void> {
    const { bot, chat, messageId } = message;
    await write(
        scope,
        `${KeyStart.Shown}${bot}:${chat}:${messageId}`,
        message,
        PERSONAL_SCREEN_STAYS_IN_MS,
    );
}

export async function readShownTooLong(
    scope: MedusaContainer,
    most: number,
): Promise<readonly ShownMessage[]> {
    const rows = await serviceOf(scope).listTelegramSessions(
        {
            expires_at: { $lte: new Date() },
            key: { $like: `${KeyStart.Shown}%` },
        },
        { order: { expires_at: 'ASC' }, select: ['content'], take: most },
    );
    return rows.map(({ content }) => ShownMessage.parse(content));
}

export async function forgetShown(
    scope: MedusaContainer,
    { bot, chat, messageId }: Omit<ShownMessage, 'isFile'>,
): Promise<void> {
    await remove(scope, `${KeyStart.Shown}${bot}:${chat}:${messageId}`);
}
