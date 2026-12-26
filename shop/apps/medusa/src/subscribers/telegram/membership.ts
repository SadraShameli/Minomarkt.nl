import type { MedusaContainer } from '@medusajs/framework/types';
import { ShopEvent } from '@minomarkt/shared/events';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { listen } from '../../lib/listen.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import {
    followMembership,
    Membership,
} from '../../workflows/telegram/follow-membership.ts';
import { moveChat } from '../../workflows/telegram/move-chat.ts';
import { telegramSetup } from '../../workflows/telegram/telegram-setup.ts';

const OUTSIDE: ReadonlySet<string> = new Set(['kicked', 'left']);
const ADMINISTRATOR = 'administrator';
const OWN_CHAT = 'private';

const Member = z.object({
    can_manage_topics: z.boolean().optional(),
    is_member: z.boolean().optional(),
    status: z.string(),
});

type Member = z.infer<typeof Member>;

const Update = z.object({
    message: z
        .object({
            chat: z.object({ id: z.number() }),
            migrate_from_chat_id: z.number().optional(),
            migrate_to_chat_id: z.number().optional(),
        })
        .optional(),
    my_chat_member: z
        .object({
            chat: z.object({ id: z.number(), type: z.string() }),
            new_chat_member: Member,
            old_chat_member: Member,
        })
        .optional(),
});

type Update = z.infer<typeof Update>;

interface NewNumber {
    readonly from: string;
    readonly to: string;
}

interface Change {
    readonly chat: string;
    readonly membership: Membership;
    readonly needsTopics: boolean;
}

function newNumberOf({ message }: Update): NewNumber | null {
    if (message === undefined) {
        return null;
    }
    const {
        chat: { id },
        migrate_from_chat_id: from,
        migrate_to_chat_id: to,
    } = message;
    if (to !== undefined) {
        return { from: String(id), to: String(to) };
    }
    return from === undefined ? null : { from: String(from), to: String(id) };
}

function isOutside({ is_member: isMember, status }: Member): boolean {
    return OUTSIDE.has(status) || isMember === false;
}

function changeOf({ my_chat_member: change }: Update): Change | null {
    if (change === undefined || change.chat.type === OWN_CHAT) {
        return null;
    }
    const { chat, new_chat_member: now, old_chat_member: before } = change;
    const isAdministrator = now.status === ADMINISTRATOR;
    const wasAdministrator = before.status === ADMINISTRATOR;
    let membership: Membership = Membership.Changed;
    if (isOutside(now)) {
        membership = Membership.Removed;
    } else if (isAdministrator && !wasAdministrator) {
        membership = Membership.Promoted;
    } else if (isOutside(before)) {
        membership = Membership.Returned;
    }
    return {
        chat: String(chat.id),
        membership,
        needsTopics:
            isAdministrator &&
            now.can_manage_topics === true &&
            before.can_manage_topics !== true,
    };
}

async function setUp(scope: MedusaContainer, bot: string): Promise<void> {
    await telegramSetup(scope).run({
        input: { bot, channel: Channel.Telegram, person: null },
    });
}

async function followUpdate(
    scope: MedusaContainer,
    updateId: string,
): Promise<void> {
    const [row] = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramUpdates({ id: updateId }, { take: 1 });
    if (!row) {
        return;
    }
    const { bot, content } = row;
    const update = Update.parse(content);
    const number = newNumberOf(update);
    if (number !== null) {
        const { result: moved } = await moveChat(scope).run({
            input: { bot, ...number },
        });
        if (moved !== null) {
            await setUp(scope, bot);
        }
        return;
    }
    const change = changeOf(update);
    if (change === null) {
        return;
    }
    const { chat, membership, needsTopics } = change;
    const {
        result: { isKnown },
    } = await followMembership(scope).run({
        input: { bot, chat, membership, updateId },
    });
    if (isKnown && needsTopics) {
        await setUp(scope, bot);
    }
}

const listener = listen(
    ShopEvent.TelegramUpdate,
    'telegram/membership',
    ({ content: { updateId }, scope }) => followUpdate(scope, updateId),
    {
        foundBy: {
            none: 'the owner sees the state of every chat after "Botverbinding vernieuwen"',
        },
    },
);

export default listener;

export const config = listener.config;
