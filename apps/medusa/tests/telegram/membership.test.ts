import type { MedusaContainer } from '@medusajs/framework/types';
import { Bot } from 'grammy';
import type { Update } from 'grammy/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShopContext } from '~/telegram/context';
import { followChats } from '~/telegram/membership';

const calls = vi.hoisted(() => ({
    follow: vi.fn(),
    move: vi.fn(),
    setUp: vi.fn(),
}));

vi.mock('~/workflows/telegram/follow-membership', () => ({
    followMembership: () => ({ run: calls.follow }),
    Membership: {
        Changed: 'changed',
        Promoted: 'promoted',
        Removed: 'removed',
        Returned: 'returned',
    },
}));
vi.mock('~/workflows/telegram/move-chat', () => ({
    moveChat: () => ({ run: calls.move }),
}));
vi.mock('~/workflows/telegram/telegram-setup', () => ({
    telegramSetup: () => ({ run: calls.setUp }),
}));

const SETUP = {
    input: { bot: 'kitchen', channel: 'telegram', person: null },
};

const ME = {
    first_name: 'Mino',
    id: 1,
    is_bot: true,
    username: 'mino_example_bot',
};
const later = vi.fn();

async function hear(update: object): Promise<void> {
    const bot = new Bot<ShopContext>('1:invented-token', {
        botInfo: ME as never,
    });
    bot.use(followChats({} as MedusaContainer, 'kitchen'), later);
    await bot.handleUpdate(update as Update);
}

function change(before: object, now: object, type = 'supergroup') {
    return {
        my_chat_member: {
            chat: { id: -1001, type },
            new_chat_member: now,
            old_chat_member: before,
        },
        update_id: 7,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.follow.mockResolvedValue({ result: { isKnown: true } });
    calls.move.mockResolvedValue({ result: { id: 'tgchat_1' } });
});

describe('what Telegram says about the bot itself', () => {
    it.each([
        [{ status: 'member' }, { status: 'kicked' }, 'removed'],
        [{ status: 'administrator' }, { status: 'left' }, 'removed'],
        [
            { status: 'member' },
            { is_member: false, status: 'restricted' },
            'removed',
        ],
        [{ status: 'left' }, { status: 'member' }, 'returned'],
    ])('from %o to %o is %s', async (before, now, membership) => {
        await hear(change(before, now));
        expect(calls.follow).toHaveBeenCalledExactlyOnceWith({
            input: {
                bot: 'kitchen',
                chat: '-1001',
                membership,
                updateId: '7',
            },
        });
        expect(calls.setUp).not.toHaveBeenCalled();
    });

    it('makes the topics after the bot became administrator', async () => {
        await hear(
            change(
                { status: 'member' },
                { can_manage_topics: true, status: 'administrator' },
            ),
        );
        expect(calls.follow.mock.calls[0]?.[0]).toMatchObject({
            input: { membership: 'promoted' },
        });
        expect(calls.setUp).toHaveBeenCalledExactlyOnceWith(SETUP);
    });

    it('sets up nothing for a group that the shop does not use', async () => {
        calls.follow.mockResolvedValue({ result: { isKnown: false } });
        await hear(
            change(
                { status: 'left' },
                { can_manage_topics: true, status: 'administrator' },
            ),
        );
        expect(calls.setUp).not.toHaveBeenCalled();
    });

    it('makes the topics without an alert when only that right is new', async () => {
        await hear(
            change(
                { can_manage_topics: false, status: 'administrator' },
                { can_manage_topics: true, status: 'administrator' },
            ),
        );
        expect(calls.follow.mock.calls[0]?.[0]).toMatchObject({
            input: { membership: 'changed' },
        });
        expect(calls.setUp).toHaveBeenCalledOnce();
    });

    it('leaves a person who blocks the bot to the sending itself', async () => {
        await hear(
            change({ status: 'member' }, { status: 'kicked' }, 'private'),
        );
        expect(calls.follow).not.toHaveBeenCalled();
    });

    it.each([
        { chat: { id: -1 }, migrate_to_chat_id: -1002 },
        { chat: { id: -1002 }, migrate_from_chat_id: -1 },
    ])('follows a group to its new number', async (message) => {
        await hear({ message, update_id: 7 });
        expect(calls.move).toHaveBeenCalledWith({
            input: { bot: 'kitchen', from: '-1', to: '-1002' },
        });
        expect(calls.setUp).toHaveBeenCalledExactlyOnceWith(SETUP);
    });

    it('sets up nothing when the group was moved before', async () => {
        calls.move.mockResolvedValue({ result: null });
        await hear({
            message: { chat: { id: -1 }, migrate_to_chat_id: -1002 },
            update_id: 7,
        });
        expect(calls.setUp).not.toHaveBeenCalled();
    });

    it.each([
        { message: { chat: { id: 5 }, text: 'Hoi' }, update_id: 7 },
        { callback_query: { id: '1' }, update_id: 7 },
    ])('passes another update on', async (update) => {
        await hear(update);
        expect(later).toHaveBeenCalledOnce();
        expect(calls.follow).not.toHaveBeenCalled();
        expect(calls.move).not.toHaveBeenCalled();
    });
});
