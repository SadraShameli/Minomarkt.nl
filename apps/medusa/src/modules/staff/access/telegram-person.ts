import type { MedusaContainer } from '@medusajs/framework/types';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';

import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';

import { TelegramRefusal } from './log-details';
import { findMember, toStaffPerson } from './staff-person';

export type TelegramAnswer =
    | { readonly person: StaffPerson; readonly refusal: null }
    | { readonly person: null; readonly refusal: TelegramRefusal };

async function findPerson(
    scope: MedusaContainer,
    userId: string,
): Promise<StaffPerson | null> {
    const [account] = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffAccounts({ telegram_user_id: userId }, { take: 1 });
    const member =
        account && (await findMember(scope, { id: account.staff_member_id }));
    return member ? toStaffPerson(member, false) : null;
}

async function isChatOn(
    scope: MedusaContainer,
    bot: string,
    chatId: string,
): Promise<boolean> {
    const [chat] = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramChats(
            { bot, chat_id: chatId, on: true },
            { select: ['id'], take: 1 },
        );
    return chat !== undefined;
}

export async function readTelegramPerson(
    scope: MedusaContainer,
    chatId: string,
    userId: string,
    bot: string,
): Promise<TelegramAnswer> {
    const [person, isOn] = await Promise.all([
        findPerson(scope, userId),
        isChatOn(scope, bot, chatId),
    ]);
    if (person === null) {
        return { person, refusal: TelegramRefusal.NotLinked };
    }
    return isOn
        ? { person, refusal: null }
        : { person: null, refusal: TelegramRefusal.ChatOff };
}
