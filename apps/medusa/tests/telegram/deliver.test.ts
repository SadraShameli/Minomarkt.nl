import type { MedusaContainer } from '@medusajs/framework/types';
import { Notice } from '@minomarkt/emails/chat/texts';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Api, Context } from 'grammy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { ShopContext } from '~/telegram/context';
import {
    answerFirst,
    closeMessage,
    deliver,
    deliverFile,
} from '~/telegram/deliver';
import type { Screen } from '~/telegram/screen';
import { rememberShown } from '~/telegram/session-store';

vi.mock('~/telegram/session-store', () => ({
    rememberShown: vi.fn(),
}));

const from = { first_name: 'Invented', id: 1001, is_bot: false };
const OWN = { first_name: 'Invented', id: 1001, type: 'private' };
const GROUP = { id: -100, title: 'Invented', type: 'supergroup' };
const REFUSAL = { description: 'Forbidden: invented', error_code: 403 };

type Refusal = typeof REFUSAL;

const screen: Screen = {
    isPrivate: true,
    isProtected: true,
    sections: [{ lines: ['Bestelling #1234'] }],
    title: '',
};

let calls: { method: string; payload: Record<string, unknown> }[];
let refuse: (method: string, payload: object) => Refusal | null;
let cards: object[];
let alerts: object[];

const scope = {
    resolve: (name: string) =>
        name === SYSTEM_MODULE
            ? { listMessages: async () => alerts }
            : {
                  listTelegramCards: async () => cards,
                  listTelegramChats: async () => [{ id: 'tgchat_1' }],
              },
} as unknown as MedusaContainer;

function makeContext(update: object): ShopContext {
    const api = new Api('1:invented-token');
    api.config.use(async (_, method, payload) => {
        calls.push({ method, payload: { ...payload } });
        const refusal = refuse(method, payload);
        return (
            refusal
                ? { ok: false, ...refusal }
                : { ok: true, result: { message_id: 55 } }
        ) as never;
    });
    const context = new Context(
        { update_id: 7, ...update },
        api,
        {} as never,
    ) as ShopContext;
    context.shop = { bot: 'kitchen', scope } as ShopContext['shop'];
    return context;
}

function command(chat: object) {
    return makeContext({
        message: { chat, date: 1, from, message_id: 5, text: '/open' },
    });
}

function tap(chat: object, message: object = {}) {
    return makeContext({
        callback_query: {
            chat_instance: '1',
            data: '2:s:oc:1234:',
            from,
            id: 'tap_1',
            message: { chat, date: 1, message_id: 5, ...message },
        },
    });
}

function methods(): string[] {
    return calls.map(({ method }) => method);
}

beforeEach(() => {
    vi.clearAllMocks();
    calls = [];
    cards = [];
    alerts = [];
    refuse = () => null;
});

describe('a new screen', () => {
    it('is only seen by who asked for it in a group', async () => {
        await deliver(command(GROUP), screen);
        expect(calls).toEqual([
            {
                method: 'sendMessage',
                payload: matching(
                    expect.objectContaining({
                        chat_id: -100,
                        ephemeral_message_parameters: { receiver_user_id: 1001 },
                        protect_content: true,
                    }),
                ),
            },
        ]);
        expect(rememberShown).not.toHaveBeenCalled();
    });

    it('goes to the own chat when the group refuses it', async () => {
        refuse = (_, payload) =>
            'ephemeral_message_parameters' in payload ? REFUSAL : null;
        await deliver(command(GROUP), screen);
        expect(calls[1]?.payload).toMatchObject({ chat_id: 1001 });
        expect(rememberShown).toHaveBeenCalledExactlyOnceWith(scope, {
            bot: 'kitchen',
            chat: '1001',
            isFile: false,
            messageId: 55,
        });
    });

    it('ends with how to open that chat, without its content', async () => {
        refuse = (_, payload) =>
            'text' in payload && payload.text === Notice.OpenOwnChat
                ? null
                : REFUSAL;
        await deliver(command(GROUP), screen);
        expect(calls).toHaveLength(3);
        expect(calls[2]?.payload).toEqual({
            chat_id: -100,
            text: Notice.OpenOwnChat,
        });
    });

    it('is remembered in an own chat only when it is personal', async () => {
        await deliver(command(OWN), { ...screen, isProtected: false });
        expect(rememberShown).not.toHaveBeenCalled();
        await deliver(command(OWN), screen);
        expect(rememberShown).toHaveBeenCalledOnce();
    });
});

describe('a tap', () => {
    const shown = { has_protected_content: true };

    it('changes the same screen', async () => {
        await deliver(tap(OWN, shown), screen);
        expect(methods()).toEqual(['editMessageText']);
        expect(rememberShown).toHaveBeenCalledWith(
            scope,
            expect.objectContaining({ messageId: 5 }),
        );
    });

    it('changes a screen in a group that only one person sees', async () => {
        await deliver(
            tap(GROUP, {
                ...shown,
                ephemeral_message_id: 9,
                receiver_user: from,
            }),
            screen,
        );
        expect(methods()).toEqual(['editEphemeralMessageText']);
    });

    it('never puts personal data in a message that can be passed on', async () => {
        await deliver(tap(OWN), screen);
        expect(methods()).toEqual(['sendMessage', 'deleteMessage']);
        expect(calls[0]?.payload).toMatchObject({ protect_content: true });
    });

    it.each(['card', 'alert'])('leaves a posted %s alone', async (kind) => {
        (kind === 'card' ? cards : alerts).push({ id: 'invented_1' });
        await deliver(tap(OWN, shown), screen);
        expect(methods()).toEqual(['sendMessage']);
    });

    it('leaves every message of a group alone', async () => {
        await deliver(tap(GROUP, shown), screen);
        expect(methods()).toEqual(['sendMessage']);
    });

    it('is done when nothing changed', async () => {
        refuse = () => ({
            description: 'Bad Request: message is not modified: invented',
            error_code: 400,
        });
        await deliver(tap(OWN, shown), screen);
        expect(methods()).toEqual(['editMessageText']);
    });

    it('sends a new one when the old one is gone', async () => {
        refuse = (method) =>
            method === 'sendMessage'
                ? null
                : {
                      description: 'Bad Request: message to edit not found',
                      error_code: 400,
                  };
        await deliver(tap(OWN, shown), screen);
        expect(methods()).toEqual([
            'editMessageText',
            'sendMessage',
            'deleteMessage',
        ]);
    });
});

describe('a file', () => {
    const file = {
        bytes: new Uint8Array([1]),
        isProtected: true,
        name: 'bon.pdf',
    };

    it('never goes to a group', async () => {
        await deliverFile(tap(GROUP), file);
        expect(calls).toEqual([
            {
                method: 'sendDocument',
                payload: matching(expect.objectContaining({ chat_id: 1001 })),
            },
            {
                method: 'answerCallbackQuery',
                payload: matching(
                    expect.objectContaining({
                        text: Notice.FileInOwnChat,
                    }),
                ),
            },
        ]);
        expect(rememberShown).toHaveBeenCalledWith(
            scope,
            expect.objectContaining({ isFile: true }),
        );
    });

    it('answers a tap only once when that came first', async () => {
        const inOwnChat = tap(OWN);
        await answerFirst(inOwnChat, 'Bezig');
        await deliverFile(inOwnChat, file);
        expect(methods()).toEqual(['answerCallbackQuery', 'sendDocument']);
    });

    it('goes on when the first answer comes too late', async () => {
        refuse = (method) =>
            method === 'answerCallbackQuery' ? REFUSAL : null;
        const inGroup = tap(GROUP);
        await answerFirst(inGroup, 'Bezig');
        await deliverFile(inGroup, file);
        expect(
            methods().filter((method) => method === 'answerCallbackQuery'),
        ).toHaveLength(1);
        expect(
            calls.some(({ payload }) =>
                String(payload.text).includes(Notice.FileInOwnChat),
            ),
        ).toBe(true);
    });

    it('says how to open a chat that was never opened', async () => {
        refuse = (method) => (method === 'sendDocument' ? REFUSAL : null);
        await deliverFile(tap(GROUP), file);
        expect(calls[1]?.payload).toMatchObject({ text: Notice.OpenOwnChat });
    });
});

describe('closing', () => {
    it('removes a screen', async () => {
        await closeMessage(tap(OWN));
        await closeMessage(
            tap(GROUP, { ephemeral_message_id: 9, receiver_user: from }),
        );
        expect(methods()).toEqual(['deleteMessage', 'deleteEphemeralMessage']);
    });

    it('takes the buttons away when it is too old to remove', async () => {
        refuse = (method) => (method === 'deleteMessage' ? REFUSAL : null);
        await closeMessage(tap(OWN));
        expect(methods()).toEqual(['deleteMessage', 'editMessageReplyMarkup']);
    });

    it('never removes a card', async () => {
        cards.push({ id: 'tgcard_1' });
        await closeMessage(tap(OWN));
        expect(calls).toEqual([]);
    });
});
