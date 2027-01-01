import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { AlertGroup, ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { Channel } from '@minomarkt/shared/values/people';
import { FormKind } from '@minomarkt/shared/values/requests';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';
import { logAction } from '~/workflows/access/log-action';
import { requireSameState, stateOf } from '~/workflows/catalogue/state-of';

const LONGEST_LABEL = 200;
const FIELDS = ['chats'];

export const WantedChat = z.strictObject({
    alerts: z.array(z.enum(AlertGroup)).optional(),
    bot: z.string().min(1),
    chatId: z.string().regex(/^-?\d{1,20}$/),
    events: z.array(z.enum(ChatEvent)),
    forms: z.array(z.enum(FormKind)),
    id: Id.nullable(),
    label: z.string().trim().min(1).max(LONGEST_LABEL),
    on: z.boolean(),
    silent: z.boolean(),
});

export type WantedChat = z.infer<typeof WantedChat>;

export const ChatsBody = z.strictObject({
    chats: z.array(WantedChat),
    seen: z.string().min(1),
});

export interface SavedChat extends WantedChat {
    readonly id: string;
    readonly topics: number;
}

export interface ChatsForOwner {
    readonly chats: readonly SavedChat[];
    readonly savedState: string;
}

export interface SaveChatsInput {
    readonly chats: readonly WantedChat[];
    readonly key: string;
    readonly person: StaffPerson;
    readonly seen: string;
}

function telegramOf(scope: MedusaContainer): TelegramService {
    return scope.resolve<TelegramService>(TELEGRAM_MODULE);
}

function refuse(...fields: readonly string[]): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: fields.map((field) => ({ fault: DetailFault.Invalid, field })),
    });
}

async function readChats(scope: MedusaContainer): Promise<SavedChat[]> {
    const rows = await telegramOf(scope).listTelegramChats(
        {},
        { order: { label: 'ASC' }, take: null },
    );
    return rows.map((row) => ({
        alerts: z.array(z.enum(AlertGroup)).parse(row.alerts),
        bot: row.bot,
        chatId: row.chat_id,
        events: z.array(z.enum(ChatEvent)).parse(row.events),
        forms: z.array(z.enum(FormKind)).parse(row.forms),
        id: row.id,
        label: row.label,
        on: row.on,
        silent: row.silent,
        topics: Object.keys(row.topics ?? {}).length,
    }));
}

function contentOf(chats: readonly SavedChat[]) {
    return chats
        .map(({ topics: _topics, ...chat }) => chat)
        .toSorted((one, other) => one.id.localeCompare(other.id, 'en'));
}

export async function readChatsForOwner(
    scope: MedusaContainer,
): Promise<ChatsForOwner> {
    const chats = await readChats(scope);
    return { chats, savedState: stateOf(contentOf(chats)) };
}

async function checkChats(chats: readonly WantedChat[]): Promise<void> {
    const seen = new Set<string>();
    for (const [index, { bot, chatId }] of chats.entries()) {
        const name = `${bot}:${chatId}`;
        if (seen.has(name)) {
            refuse(`${index}.chatId`);
        }
        seen.add(name);
    }
    const { bots } = await readSettings(SettingGroup.Telegram, {
        fresh: true,
    });
    const unknown = chats.findIndex(({ bot }) =>
        bots.every(({ id }) => id !== bot),
    );
    if (unknown !== -1) {
        refuse(`${unknown}.bot`);
    }
    const isSilent = bots.some(
        ({ enabled, id }) =>
            enabled && chats.every(({ bot, on }) => !on || bot !== id),
    );
    if (isSilent) {
        refuse('chats');
    }
}

function rowOf({
    alerts,
    bot,
    chatId,
    events,
    forms,
    label,
    on,
    silent,
}: WantedChat) {
    return {
        ...(alerts && { alerts: [...alerts] }),
        bot,
        chat_id: chatId,
        events: [...events],
        forms: [...forms],
        label,
        on,
        silent,
    };
}

const saveChatsStep = createStep(
    'save-telegram-chats',
    async ({ chats, seen }: SaveChatsInput, { container }) => {
        requireSameState(contentOf(await readChats(container)), seen);
        await checkChats(chats);
        const telegram = telegramOf(container);
        const before = await telegram.listTelegramChats({}, { take: null });
        const known = new Map(before.map((row) => [row.id, row]));
        const changed = chats.flatMap((chat) => {
            const old = chat.id === null ? undefined : known.get(chat.id);
            if (chat.id !== null && !old) {
                return throwProblem(ProblemCode.NotFound, {});
            }
            const row = rowOf(chat);
            const isSame =
                old !== undefined &&
                Object.entries(row).every(
                    ([field, value]) =>
                        JSON.stringify(value) ===
                        JSON.stringify(old[field as keyof typeof row]),
                );
            const isSamePlace =
                old?.bot === row.bot && old.chat_id === row.chat_id;
            return old === undefined || isSame
                ? []
                : [
                      {
                          ...row,
                          ...(!isSamePlace && {
                              last_fault: null,
                              topics: null,
                          }),
                          id: old.id,
                      },
                  ];
        });
        const added = chats.filter(({ id }) => id === null).map(rowOf);
        const kept = new Set(chats.map(({ id }) => id));
        const gone = before.filter(({ id }) => !kept.has(id));
        await telegram.softDeleteTelegramChats(gone.map(({ id }) => id));
        await telegram.updateTelegramChats(changed);
        const made = await telegram.createTelegramChats(added);
        const isChanged = changed.length + added.length + gone.length > 0;
        return new StepResponse(
            { isChanged },
            {
                changed: changed.flatMap(({ id }) => {
                    const old = known.get(id);
                    return old
                        ? [
                              {
                                  alerts: old.alerts,
                                  bot: old.bot,
                                  chat_id: old.chat_id,
                                  events: old.events,
                                  forms: old.forms,
                                  id,
                                  label: old.label,
                                  last_fault: old.last_fault,
                                  on: old.on,
                                  silent: old.silent,
                                  topics: old.topics,
                              },
                          ]
                        : [];
                }),
                gone: gone.map(({ id }) => id),
                made: made.map(({ id }) => id),
            },
        );
    },
    async (undo, { container }) => {
        if (undo) {
            const telegram = telegramOf(container);
            await telegram.deleteTelegramChats(undo.made);
            await telegram.updateTelegramChats(undo.changed);
            await telegram.restoreTelegramChats(undo.gone);
        }
    },
);

export const saveChats = createWorkflow(
    'save-chats',
    (input: WorkflowData<SaveChatsInput>) => {
        const saved = saveChatsStep(input);
        when({ saved }, ({ saved: { isChanged } }) => isChanged).then(() => {
            emitEventStep({
                data: { fields: FIELDS, group: SettingGroup.Telegram },
                eventName: ShopEvent.SettingsChanged,
            });
            logAction(
                transform({ input }, ({ input: { key, person } }) => ({
                    action: StaffAction.SettingsChange,
                    channel: Channel.Dashboard,
                    details: { fields: FIELDS, group: SettingGroup.Telegram },
                    key,
                    person: actorOf(person),
                    result: ActionResult.Done,
                    subject: SettingGroup.Telegram,
                })),
            );
        });
        return new WorkflowResponse(saved);
    },
);
