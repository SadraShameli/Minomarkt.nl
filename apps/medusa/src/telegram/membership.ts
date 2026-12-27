import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel } from '@minomarkt/shared/values/people';
import { Composer } from 'grammy';
import type { ChatMember } from 'grammy/types';

import {
    followMembership,
    Membership,
} from '../workflows/telegram/follow-membership.ts';
import { moveChat } from '../workflows/telegram/move-chat.ts';
import { telegramSetup } from '../workflows/telegram/telegram-setup.ts';
import type { ShopContext } from './context.ts';

function isOutside(member: ChatMember): boolean {
    return (
        member.status === 'kicked' ||
        member.status === 'left' ||
        (member.status === 'restricted' && !member.is_member)
    );
}

function mayMakeTopics(member: ChatMember): boolean {
    return (
        member.status === 'administrator' && member.can_manage_topics === true
    );
}

function membershipOf(before: ChatMember, now: ChatMember): Membership {
    if (isOutside(now)) {
        return Membership.Removed;
    }
    if (now.status === 'administrator' && before.status !== 'administrator') {
        return Membership.Promoted;
    }
    return isOutside(before) ? Membership.Returned : Membership.Changed;
}

export function followChats(
    scope: MedusaContainer,
    bot: string,
): Composer<ShopContext> {
    const chats = new Composer<ShopContext>();

    async function setUp(): Promise<void> {
        await telegramSetup(scope).run({
            input: { bot, channel: Channel.Telegram, person: null },
        });
    }

    async function move(from: number, to: number): Promise<void> {
        const { result: moved } = await moveChat(scope).run({
            input: { bot, from: String(from), to: String(to) },
        });
        if (moved !== null) {
            await setUp();
        }
    }

    chats.on('message:migrate_to_chat_id', ({ chat, message }) =>
        move(chat.id, message.migrate_to_chat_id),
    );
    chats.on('message:migrate_from_chat_id', ({ chat, message }) =>
        move(message.migrate_from_chat_id, chat.id),
    );
    chats.on('my_chat_member', async ({ chat, myChatMember, update }) => {
        if (chat.type === 'private') {
            return;
        }
        const { new_chat_member: now, old_chat_member: before } = myChatMember;
        const {
            result: { isKnown },
        } = await followMembership(scope).run({
            input: {
                bot,
                chat: String(chat.id),
                membership: membershipOf(before, now),
                updateId: String(update.update_id),
            },
        });
        if (isKnown && mayMakeTopics(now) && !mayMakeTopics(before)) {
            await setUp();
        }
    });
    return chats;
}
