import {
    type ConversationData,
    conversations,
    type VersionedState,
} from '@grammyjs/conversations';
import { Notice } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Bot } from 'grammy';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { resultScreen } from '~/telegram/confirm';
import type { ShopContext } from '~/telegram/context';
import {
    answerOf,
    type Form,
    formsMiddleware,
    openForm,
} from '~/telegram/forms/base';
import { FieldKind } from '~/telegram/forms/values';
import type { Screen } from '~/telegram/screen';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

const CODE = {
    check: vi.fn(async (_: ShopContext, value: unknown) =>
        value === 'BEZET' ? 'Deze code bestaat al.' : null,
    ),
    example: 'Bijvoorbeeld ZOMER10.',
    key: 'code',
    kind: FieldKind.Text,
    label: 'Welke code gebruiken klanten?',
} as const;
const DAY = {
    example: 'Bijvoorbeeld 31-12.',
    isOptional: true,
    key: 'day',
    kind: FieldKind.Day,
    label: 'Tot en met welke datum?',
} as const;

const finish = vi.fn<Form['finish']>();
const later = vi.fn();
const form: Form = {
    fields: [CODE, DAY],
    finish,
    name: 'coupon',
    title: 'Nieuwe kortingscode',
};

const from = { first_name: 'Invented', id: 1001, is_bot: false };
const OWN = { first_name: 'Invented', id: 1001, type: 'private' };
const GROUP = { id: -100, title: 'Invented', type: 'supergroup' };

let bot: Bot<ShopContext>;
let sent: { chat_id: number; text: string }[];
let isOwnChatClosed: boolean;
let number: number;

function makeBot(): Bot<ShopContext> {
    const made = new Bot<ShopContext>('1:invented-token', {
        botInfo: {
            first_name: 'Mino',
            id: 1,
            is_bot: true,
            username: 'mino_example_bot',
        } as never,
    });
    made.api.config.use(async (_, method, payload) => {
        const message = payload as unknown as (typeof sent)[number];
        if (isOwnChatClosed && message.chat_id === from.id) {
            return {
                description: 'Forbidden: invented',
                error_code: 403,
                ok: false,
            } as never;
        }
        if (method === 'sendMessage') {
            sent.push(message);
        }
        return { ok: true, result: { message_id: 55 } } as never;
    });
    made.use(async (context, next) => {
        context.shop = { bot: 'kitchen' } as ShopContext['shop'];
        await next();
    });
    made.use(
        conversations({
            storage: {
                getStorageKey: () => '1001',
                type: 'key',
                adapter: memory,
            },
        }),
        formsMiddleware([form]),
    );
    made.use(async (context) => {
        later(context.message?.text);
        if (context.message?.text === '/coupon') {
            await openForm(context, form, 'subject');
        }
    });
    return made;
}

const StoredForm = z.custom<VersionedState<ConversationData>>(
    (value) =>
        z
            .object({ state: z.object({}), version: z.array(z.unknown()) })
            .safeParse(value).success,
);
const kept = new Map<string, string>();
const memory = {
    delete: (key: string) => {
        kept.delete(key);
    },
    read: (key: string) => {
        const text = kept.get(key);
        return text === undefined
            ? undefined
            : StoredForm.parse(JSON.parse(text));
    },
    write: (key: string, state: unknown) => {
        kept.set(key, JSON.stringify(state));
    },
};

async function type(text: string, chat: object = OWN): Promise<string> {
    number += 1;
    await bot.handleUpdate({
        message: { chat, date: 1, from, message_id: number, text },
        update_id: number,
    } as never);
    return sent.at(-1)?.text ?? '';
}

beforeEach(() => {
    vi.clearAllMocks();
    kept.clear();
    sent = [];
    isOwnChatClosed = false;
    number = 0;
    finish.mockResolvedValue(resultScreen('Gemaakt'));
    bot = makeBot();
});

describe('a form', () => {
    it('asks one question at a time and ends with all answers', async () => {
        const first = await type('/coupon');
        expect(first).toContain('stap 1 van 2');
        expect(first).toContain('<b>Welke code gebruiken klanten?</b>');
        expect(first).toContain('Bijvoorbeeld ZOMER10.');
        expect(await type('ZOMER10')).toContain('stap 2 van 2');
        expect(await type('-')).toBe('Gemaakt');
        const answers = finish.mock.calls[0]?.[1];
        const subject = finish.mock.calls[0]?.[2];
        expect(answers).toEqual({ code: 'ZOMER10', day: null });
        expect(answerOf(answers ?? {}, DAY)).toBeNull();
        expect(subject).toBe('subject');
        expect(kept.size).toBe(0);
    });

    it('goes on at the same question after a restart', async () => {
        await type('/coupon');
        await type('ZOMER10');
        bot = makeBot();
        await type('31-12-2027');
        expect(finish.mock.calls[0]?.[1]).toEqual({
            code: 'ZOMER10',
            day: '2027-12-31',
        });
        expect(CODE.check).toHaveBeenCalledOnce();
    });

    it('repeats a question after a wrong answer, with the reason', async () => {
        await type('/coupon');
        expect(await type('BEZET')).toContain('Deze code bestaat al.');
        await type('ZOMER10');
        const again = await type('ooit');
        expect(again).toContain('is niet geldig. Stuur een datum');
        expect(again).toContain('stap 2 van 2');
    });

    it.each(['stop', 'Annuleren'])('ends at "%s"', async (word) => {
        await type('/coupon');
        expect(await type(word)).toBe(Notice.Cancelled);
        await type('ZOMER10');
        expect(later).toHaveBeenLastCalledWith('ZOMER10');
        expect(finish).not.toHaveBeenCalled();
    });

    it('ends at another command, which is then done', async () => {
        await type('/coupon');
        await type('/open');
        expect(sent.at(-1)?.text).toBe(Notice.Cancelled);
        expect(later).toHaveBeenLastCalledWith('/open');
        expect(kept.size).toBe(0);
    });

    it('is gone after 15 minutes', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        await type('/coupon');
        vi.advanceTimersByTime(15 * 60_000);
        await type('ZOMER10');
        vi.useRealTimers();
        expect(later).toHaveBeenLastCalledWith('ZOMER10');
        expect(sent).toHaveLength(1);
    });

    it('shows why the work was refused', async () => {
        finish.mockImplementation(async (): Promise<Screen> =>
            throwProblem(ProblemCode.Busy, {}),
        );
        await type('/coupon');
        await type('ZOMER10');
        expect(await type('-')).toContain('hier net mee bezig');
    });
});

describe('a form that starts in a group', () => {
    it('goes on in the own chat', async () => {
        await type('/coupon', GROUP);
        expect(sent.map(({ chat_id, text }) => [chat_id, text])).toEqual([
            [1001, expect.stringContaining('stap 1 van 2')],
            [-100, Notice.FormInOwnChat],
        ]);
        await type('hallo', GROUP);
        expect(later).toHaveBeenLastCalledWith('hallo');
        expect(await type('ZOMER10')).toContain('stap 2 van 2');
    });

    it('says how to open that chat, and does not start', async () => {
        isOwnChatClosed = true;
        await type('/coupon', GROUP);
        expect(sent.map(({ text }) => text)).toEqual([Notice.OpenOwnChat]);
        expect(kept.size).toBe(0);
    });
});
