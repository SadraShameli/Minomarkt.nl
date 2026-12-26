import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';

import { throwProblem } from '../../../lib/problem.ts';
import { TELEGRAM_MODULE } from '../../telegram/index.ts';
import type { TelegramService } from '../../telegram/service.ts';
import { STAFF_MODULE } from '../index.ts';
import type { StaffService } from '../service.ts';
import { findMember, toStaffPerson } from './staff-person.ts';
import { TelegramRefusal } from './telegram-refusal.ts';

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

export async function requireTelegramPerson(
    scope: MedusaContainer,
    chatId: string,
    userId: string,
    bot: string,
): Promise<StaffPerson> {
    const { person } = await readTelegramPerson(scope, chatId, userId, bot);
    return person ?? throwProblem(ProblemCode.NotAllowed, {});
}
