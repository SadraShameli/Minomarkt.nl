import { statfs } from 'node:fs/promises';

import type { Logger, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    readMemoryShares,
    readRedisMemory,
} from '@minomarkt/observing/memory';
import { ShopPart, ShopState } from '@minomarkt/observing/shop-state';
import { askStores } from '@minomarkt/observing/stores';
import {
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { JobState } from '@minomarkt/shared/values/order';
import { subHours, subMinutes } from 'date-fns';
import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import { WORKER_STATE } from '../../jobs/worker-state.ts';
import { describeError } from '../../lib/describe-error.ts';
import { withRedis } from '../../lib/redis.ts';
import {
    MollieResult,
    readPaymentMethods,
} from '../../modules/mollie/client.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PRINTING_MODULE } from '../../modules/printing/index.ts';
import type { PrintingService } from '../../modules/printing/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { readTodayPrices } from '../cart/read-cart.ts';
import { readMenu } from '../menu/read-menu.ts';
import { type JobForStaff, readJobs } from '../messages/message-overview.ts';
import { subjectText, SubjectType } from '../messages/person-message.ts';
import { askMonitor, readBackupState } from './read-backup-state.ts';

export const FULL_DISK = 0.8;
export const FULL_MEMORY = 0.9;
export const REDIS_MEMORY_BYTES = 512 * 1024 ** 2;

const LONGEST_PART_MS = 5_000;
const MOLLIE_KEPT_MS = 60_000;
const MINUTES_TO_TELL = 2;
const HOURS_LOOKED_BACK = 24;
const MINUTES_TO_PRINT = 5;
const MINUTES_OF_FAILING_JOB = 15;
const TRIES_OF_FAILING_MESSAGE = 3;

const NewestVariant = z.tuple([z.object({ id: z.string() })]);
const FirstRegion = z.tuple([
    z.object({ currency_code: z.string(), id: z.string() }),
]);
const WorkerNote = z.object({ commit: z.string().nullable() });
const PostgresMemory = z.tuple([
    z.object({ share: z.coerce.number().nullable() }),
]);

type Look = (scope: MedusaContainer, now: Date) => Promise<boolean>;

export function isDiskGood(blocks: number, free: number): boolean {
    return 1 - free / blocks < FULL_DISK;
}

export function areJobsGood(jobs: readonly JobForStaff[], now: Date): boolean {
    const oldest = subMinutes(now, MINUTES_OF_FAILING_JOB);
    return jobs.every(({ lastGoodRun, lastRun }) => {
        const hasFailed =
            lastRun !== null &&
            lastRun.finished_at !== null &&
            !lastRun.complete;
        return (
            !hasFailed ||
            (lastGoodRun !== null && lastGoodRun.started_at > oldest)
        );
    });
}

async function lookAtPrice(scope: MedusaContainer): Promise<boolean> {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY);
    const [variants, regions] = await Promise.all([
        query.graph({
            entity: 'product_variant',
            fields: ['id'],
            filters: { product: { status: 'published' } },
            pagination: { take: 1 },
        }),
        query.graph({
            entity: 'region',
            fields: ['id', 'currency_code'],
            pagination: { take: 1 },
        }),
    ]);
    const [{ id }] = NewestVariant.parse(variants.data);
    const [region] = FirstRegion.parse(regions.data);
    const prices = await readTodayPrices(
        scope,
        { currencyCode: region.currency_code, regionId: region.id },
        [id],
    );
    return prices.has(id);
}

let mollieKept: { readonly good: boolean; readonly until: number } | null =
    null;

async function lookAtMollie(
    _scope: MedusaContainer,
    now: Date,
): Promise<boolean> {
    if (mollieKept === null || mollieKept.until <= now.getTime()) {
        const methods = await readPaymentMethods();
        mollieKept = {
            good: methods.result === MollieResult.Done && methods.value > 0,
            until: now.getTime() + MOLLIE_KEPT_MS,
        };
    }
    return mollieKept.good;
}

async function lookAtOrders(
    scope: MedusaContainer,
    now: Date,
): Promise<boolean> {
    const orders = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                received_at: {
                    $gte: subHours(now, HOURS_LOOKED_BACK),
                    $lt: subMinutes(now, MINUTES_TO_TELL),
                },
            },
            { select: ['order_id'], take: null },
        );
    const ids = orders.map(({ order_id }) => order_id);
    if (ids.length === 0) {
        return true;
    }
    const subjects = new Map(
        ids.map((id) => [subjectText({ id, type: SubjectType.Order }), id]),
    );
    const [cards, mails] = await Promise.all([
        scope
            .resolve<TelegramService>(TELEGRAM_MODULE)
            .listTelegramCards(
                { order_id: ids },
                { select: ['order_id'], take: null },
            ),
        scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
            {
                channel: MessageChannel.Email,
                key: { $like: `alert:${AlertKind.OrderNew}:%` },
                state: MessageState.Sent,
                subject: [...subjects.keys()],
            },
            { select: ['subject'], take: null },
        ),
    ]);
    const told = new Set([
        ...cards.map(({ order_id }) => order_id),
        ...mails.map(({ subject }) => subjects.get(subject)),
    ]);
    return ids.every((id) => told.has(id));
}

async function lookAtWorker(): Promise<boolean> {
    const text = await withRedis((redis) => redis.get(WORKER_STATE));
    if (text === null) {
        return false;
    }
    const { commit } = WorkerNote.parse(JSON.parse(text));
    return commit === (process.env.SHOP_COMMIT || null);
}

async function lookAtMessages(
    scope: MedusaContainer,
    now: Date,
): Promise<boolean> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const [trying, failed] = await Promise.all([
        system.listMessages(
            {
                attempts: { $gte: TRIES_OF_FAILING_MESSAGE },
                state: [MessageState.Open, MessageState.Sending],
            },
            { select: ['id'], take: 1 },
        ),
        system.listMessages(
            {
                state: MessageState.Failed,
                updated_at: { $gte: subHours(now, 1) },
            },
            { select: ['id'], take: 1 },
        ),
    ]);
    return trying.length === 0 && failed.length === 0;
}

async function lookAtPrints(
    scope: MedusaContainer,
    now: Date,
): Promise<boolean> {
    const printing = scope.resolve<PrintingService>(PRINTING_MODULE);
    const [waiting, uncertain] = await Promise.all([
        printing.listPrintJobs(
            {
                state: [
                    JobState.Queued,
                    JobState.Claimed,
                    JobState.Submitting,
                ],
                updated_at: { $lt: subMinutes(now, MINUTES_TO_PRINT) },
            },
            { select: ['id'], take: 1 },
        ),
        printing.listPrintJobs(
            {
                state: [JobState.Failed, JobState.Uncertain],
                updated_at: { $gte: subHours(now, 1) },
            },
            { select: ['id'], take: 1 },
        ),
    ]);
    return waiting.length === 0 && uncertain.length === 0;
}

async function lookAtCopies(scope: MedusaContainer): Promise<boolean> {
    const { changes, copies } = await readBackupState(scope);
    return (
        changes.good &&
        (copies === null ||
            (copies.copy.good && copies.photos.good && copies.restoreTest.good))
    );
}

async function lookAtDisk(): Promise<boolean> {
    const { bavail, blocks } = await statfs(
        readEnvironment().MEASUREMENTS_FOLDER ?? '/',
    );
    return isDiskGood(blocks, bavail);
}

async function lookAtMemory(): Promise<boolean> {
    const [shares, redisBytes, postgres] = await Promise.all([
        withRedis(readMemoryShares),
        withRedis(readRedisMemory),
        askMonitor(
            (database) => database`SELECT monitor.memory_share() AS share`,
        ),
    ]);
    const [{ share }] = PostgresMemory.parse(postgres);
    return [...shares, redisBytes / REDIS_MEMORY_BYTES, share ?? 0].every(
        (used) => used < FULL_MEMORY,
    );
}

const LOOKS: Readonly<
    Record<
        Exclude<
            ShopPart,
            typeof ShopPart.Database | typeof ShopPart.Redis
        >,
        Look
    >
> = {
    [ShopPart.Copies]: lookAtCopies,
    [ShopPart.Disk]: lookAtDisk,
    [ShopPart.Jobs]: async (scope, now) =>
        areJobsGood(await readJobs(scope), now),
    [ShopPart.Memory]: lookAtMemory,
    [ShopPart.Menu]: async (scope) =>
        (await readMenu(scope)).dishes.length > 0,
    [ShopPart.Messages]: lookAtMessages,
    [ShopPart.Mollie]: lookAtMollie,
    [ShopPart.OrdersTold]: lookAtOrders,
    [ShopPart.Price]: lookAtPrice,
    [ShopPart.Prints]: lookAtPrints,
    [ShopPart.Worker]: lookAtWorker,
};

export async function inTime(
    logger: Logger,
    part: string,
    look: () => Promise<boolean>,
): Promise<boolean> {
    const { promise, reject } = Promise.withResolvers<never>();
    const timer = setTimeout(
        () => reject(new DOMException('Too slow', 'TimeoutError')),
        LONGEST_PART_MS,
    );
    try {
        return await Promise.race([look(), promise]);
    } catch (error) {
        logger.error(
            `The check of the shop: ${part} does not answer: ${describeError(error)}`,
        );
        return false;
    } finally {
        clearTimeout(timer);
    }
}

export async function readShopState(
    scope: MedusaContainer,
): Promise<ShopState> {
    const logger = scope.resolve(ContainerRegistrationKeys.LOGGER);
    const { MEDUSA_DATABASE_URL, REDIS_URL } = readEnvironment();
    const now = new Date();
    const looks = Object.entries(LOOKS).map(
        async ([part, look]) =>
            [part, await inTime(logger, part, () => look(scope, now))] as const,
    );
    const [stores, parts] = await Promise.all([
        askStores({ database: MEDUSA_DATABASE_URL, redis: REDIS_URL }),
        Promise.all(looks),
    ]);
    return ShopState.parse({ ...Object.fromEntries(parts), ...stores });
}
