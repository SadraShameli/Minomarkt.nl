import type { MedusaContainer } from '@medusajs/framework/types';
import { subMinutes } from 'date-fns';
import type { Update } from 'grammy/types';
import { z } from 'zod';

import { SmallLock, underSmallLock } from '../lib/locks.ts';
import { TELEGRAM_MODULE } from '../modules/telegram/index.ts';
import type { TelegramService } from '../modules/telegram/service.ts';
import { openBot } from './bot.ts';
import { reportFault } from './faults.ts';
import { isLate, noteArrival } from './late.ts';

const MINUTES_FOR_THE_EVENT = 1;
const UPDATES_PER_TURN = 200;

const Person = z.object({ id: z.number() });

const Sender = z.object({
    callback_query: z.object({ from: Person }).optional(),
    message: z.object({ from: Person.optional() }).optional(),
});

const SavedUpdate = z.custom<Update>(
    (value) =>
        z.looseObject({ update_id: z.number() }).safeParse(value).success,
);

function serviceOf(scope: MedusaContainer): TelegramService {
    return scope.resolve<TelegramService>(TELEGRAM_MODULE);
}

function senderOf(update: Update): string | null {
    const { callback_query, message } = Sender.parse(update);
    const sender = callback_query?.from ?? message?.from;
    return sender === undefined ? null : String(sender.id);
}

async function readOpen(scope: MedusaContainer, id: string) {
    const [row] = await serviceOf(scope).listTelegramUpdates(
        { handled_at: null, id },
        { take: 1 },
    );
    return row ?? null;
}

async function tryToHandle(
    scope: MedusaContainer,
    botId: string,
    update: Update,
): Promise<{ readonly error: unknown } | null> {
    try {
        const bot = await openBot(scope, botId);
        if (bot === null) {
            throw new Error('The key of this bot cannot be read');
        }
        await bot.handleUpdate(update);
        return null;
    } catch (error) {
        return { error };
    }
}

async function handleOpen(scope: MedusaContainer, id: string): Promise<void> {
    const row = await readOpen(scope, id);
    if (row === null) {
        return;
    }
    const telegram = serviceOf(scope);
    const { attempts, bot: botId, content, received_at: receivedAt } = row;
    const update = SavedUpdate.parse(content);
    noteArrival(update, receivedAt);
    const failure = await tryToHandle(scope, botId, update);
    if (failure !== null) {
        const { error } = failure;
        await telegram.updateTelegramUpdates({
            attempts: attempts + 1,
            error: error instanceof Error ? error.name : 'unknown',
            handled_at: isLate(receivedAt) ? new Date() : null,
            id,
        });
        reportFault(error, botId);
        if (isLate(receivedAt)) {
            return;
        }
        throw new Error('A message from Telegram could not be handled');
    }
    await telegram.updateTelegramUpdates({
        attempts: attempts + 1,
        error: null,
        handled_at: new Date(),
        id,
    });
}

export async function handleSaved(
    scope: MedusaContainer,
    id: string,
): Promise<void> {
    const row = await readOpen(scope, id);
    if (row === null) {
        return;
    }
    const sender = senderOf(SavedUpdate.parse(row.content));
    if (sender === null) {
        await handleOpen(scope, id);
        return;
    }
    await underSmallLock(scope, SmallLock.telegram(row.bot, sender), () =>
        handleOpen(scope, id),
    );
}

export async function readLeftOpen(
    scope: MedusaContainer,
): Promise<readonly string[]> {
    const rows = await serviceOf(scope).listTelegramUpdates(
        {
            handled_at: null,
            received_at: {
                $lte: subMinutes(new Date(), MINUTES_FOR_THE_EVENT),
            },
        },
        {
            order: { received_at: 'ASC' },
            select: ['id'],
            take: UPDATES_PER_TURN,
        },
    );
    return rows.map(({ id }) => id);
}
