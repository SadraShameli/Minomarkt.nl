import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ActionCode,
    ButtonKind,
    readButton,
    ScreenCode,
} from '@minomarkt/emails/chat/buttons';
import { code } from '@minomarkt/emails/chat/markup';
import { ButtonText, StrangerText } from '@minomarkt/emails/chat/texts';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ActorKind, Channel, type Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import type { Context, MiddlewareFn } from 'grammy';

import { countAttempt } from '../api/limits/count.ts';
import { throwProblem } from '../lib/problem.ts';
import {
    actorOf,
    logView,
    writeLog,
    writeRefused,
} from '../modules/staff/access/log.ts';
import { LoggedAction } from '../modules/staff/access/log-details.ts';
import { hasRole } from '../modules/staff/access/require-staff.ts';
import { readTelegramPerson } from '../modules/staff/access/telegram-person.ts';
import { TelegramRefusal } from '../modules/staff/access/telegram-refusal.ts';
import { isOwnChat } from './answer.ts';
import type { ShopContext } from './context.ts';
import { deliver } from './deliver.ts';
import type { Screen } from './screen.ts';

const COMMAND = /^\/(\w{1,32})(?:@(\w+))?(?:\s+([\s\S]*))?$/;

export const AskedKind = {
    Command: 'command',
    Tap: 'tap',
    Text: 'text',
} as const;

export type AskedKind = (typeof AskedKind)[keyof typeof AskedKind];

export type Asked =
    | {
          readonly kind: typeof AskedKind.Command;
          readonly name: string;
          readonly words: string;
      }
    | { readonly data: string; readonly kind: typeof AskedKind.Tap }
    | { readonly kind: typeof AskedKind.Text; readonly text: string };

export function readAsked(
    context: Pick<Context, 'callbackQuery' | 'chat' | 'me' | 'message'>,
): Asked | null {
    const { callbackQuery, me, message } = context;
    if (callbackQuery) {
        return { data: callbackQuery.data ?? '', kind: AskedKind.Tap };
    }
    const text = message?.text;
    if (text === undefined) {
        return null;
    }
    const command = COMMAND.exec(text);
    if (command) {
        const [, name = '', receiver, words = ''] = command;
        const isForUs =
            receiver === undefined ||
            receiver.toLowerCase() === me.username?.toLowerCase();
        return isForUs
            ? {
                  kind: AskedKind.Command,
                  name: name.toLowerCase(),
                  words: words.trim(),
              }
            : null;
    }
    const isToUs =
        isOwnChat(context) || message?.reply_to_message?.from?.id === me.id;
    return isToUs ? { kind: AskedKind.Text, text } : null;
}

function strangerScreen(userId: string): Screen {
    return {
        isPrivate: true,
        isProtected: false,
        rows: [[{ copy: userId, text: ButtonText.CopyId }]],
        sections: [
            {
                lines: [
                    [StrangerText.Number, code(userId)],
                    StrangerText.WhatToDo,
                ],
            },
        ],
        title: StrangerText.Title,
    };
}

function subjectOf(person: string, work: string): string {
    return [person, Channel.Telegram, work].join('|');
}

async function requireRoom(
    limit: LimitName,
    person: StaffPerson,
    work: string,
): Promise<void> {
    const { allowed, waitSeconds } = await countAttempt(
        limit,
        subjectOf(person.id, work),
    );
    if (!allowed) {
        throwProblem(ProblemCode.TooManyAttempts, { limit, waitSeconds });
    }
}

async function refuse(
    context: ShopContext,
    asked: Asked,
    {
        bot,
        refusal,
        scope,
        userId,
    }: {
        readonly bot: string;
        readonly refusal: TelegramRefusal;
        readonly scope: MedusaContainer;
        readonly userId: string;
    },
): Promise<void> {
    const { allowed } = await countAttempt(
        LimitName.AdminInteraction,
        subjectOf(userId, refusal),
    );
    if (!allowed) {
        return;
    }
    const isPrivate = isOwnChat(context);
    await writeLog(scope, {
        action: LoggedAction.ChatMessage,
        channel: Channel.Telegram,
        details: { isPrivate, reason: refusal },
        key: `chat-message:${bot}:${context.update.update_id}`,
        person: { kind: ActorKind.Guest },
        result: ActionResult.Refused,
        subject: null,
    });
    if (
        isPrivate &&
        asked.kind === AskedKind.Command &&
        refusal === TelegramRefusal.NotLinked
    ) {
        await deliver(context, strangerScreen(userId));
    }
}

export function admit(
    scope: MedusaContainer,
    bot: string,
): MiddlewareFn<ShopContext> {
    return async (context, next) => {
        const { chat, from } = context;
        const asked = readAsked(context);
        if (!chat || !from || asked === null) {
            return;
        }
        const userId = String(from.id);
        const { person, refusal } = await readTelegramPerson(
            scope,
            String(chat.id),
            userId,
            bot,
        );
        if (person === null) {
            await refuse(context, asked, { bot, refusal, scope, userId });
            return;
        }
        context.shop = { asked, bot, person, scope };
        await next();
    };
}

const COUNTER_WORK: readonly string[] = [
    '/aan',
    '/bestelling',
    '/notitie',
    '/notities',
    '/open',
    '/opgehaald',
    '/uit',
    '/vandaag',
    '/verzet',
    '/voorraad',
    '/zoek',
    ActionCode.AvailabilitySet,
    ActionCode.HandOverMany,
    ActionCode.OrderCancel,
    ActionCode.OrderDelay,
    ActionCode.OrderMove,
    ActionCode.OrderNote,
    ActionCode.OrderStep,
    ActionCode.PrintAgain,
];

const COUNTER_SCREENS: readonly ScreenCode[] = [
    ScreenCode.HandOver,
    ScreenCode.Notes,
    ScreenCode.Open,
    ScreenCode.Order,
    ScreenCode.OrderMore,
    ScreenCode.Today,
];

function workOf(asked: Asked): string | null {
    if (asked.kind === AskedKind.Command) {
        return `/${asked.name}`;
    }
    const button =
        asked.kind === AskedKind.Tap ? readButton(asked.data) : null;
    return button?.kind === ButtonKind.Action ||
        button?.kind === ButtonKind.Confirm
        ? button.code
        : null;
}

export const limitWork: MiddlewareFn<ShopContext> = async (
    { shop: { asked, person } },
    next,
) => {
    const work = workOf(asked);
    if (work !== null) {
        await requireRoom(
            COUNTER_WORK.includes(work)
                ? LimitName.CounterWork
                : LimitName.AdminInteraction,
            person,
            work,
        );
    }
    await next();
};

type Shop = Pick<ShopContext['shop'], 'person' | 'scope'>;

export async function requireLowestRole(
    { person, scope }: Shop,
    role: Role,
    subject: string,
): Promise<void> {
    if (hasRole(person, role)) {
        return;
    }
    await writeRefused(scope, actorOf(person), {
        action: LoggedAction.ChatMessage,
        channel: Channel.Telegram,
        details: { problem: ProblemCode.NotAllowed },
        subject,
    });
    throwProblem(ProblemCode.NotAllowed, {});
}

export async function openPersonal(
    { person, scope }: Shop,
    screen: ScreenCode,
    subject: string,
): Promise<void> {
    await requireRoom(
        COUNTER_SCREENS.includes(screen)
            ? LimitName.CounterView
            : LimitName.AdminPersonalData,
        person,
        screen,
    );
    await logView(scope, {
        channel: Channel.Telegram,
        person: actorOf(person),
        screen,
        subject,
    });
}
