import { statfs } from 'node:fs/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { ALERT_MAILS } from '@minomarkt/emails/lib/alerts';
import { calculateAmounts, readPointsRules } from '@minomarkt/money';
import {
    readMemoryShares,
    readRedisMemory,
} from '@minomarkt/observing/memory';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    PartCheck,
    type ShopCheck,
    ShopPart,
} from '@minomarkt/shared/shapes/shop-check';
import {
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { JobState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays, subMinutes } from 'date-fns';
import { z } from 'zod';

import { WORKER_STATE } from '../../jobs/worker-state.ts';
import { describeError } from '../../lib/describe-error.ts';
import { loadJobs } from '../../lib/jobs/run-job.ts';
import { withRedis } from '../../lib/redis.ts';
import { LEDGER_MODULE } from '../../modules/ledger/index.ts';
import type { LedgerService } from '../../modules/ledger/service.ts';
import { MollieResult, readMethods } from '../../modules/mollie/client.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PRINTING_MODULE } from '../../modules/printing/index.ts';
import type { PrintingService } from '../../modules/printing/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readKey, readSettings } from '../../modules/system/settings/read.ts';
import { KeyFault } from '../../modules/system/settings/row.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { readMenu } from '../menu/read-menu.ts';
import { SubjectType, subjectText } from '../messages/person-message.ts';
import { askMonitor, readBackupState } from './read-backup-state.ts';

const LONGEST_ANSWER_MS = 5000;
const KEEP_MOLLIE_MS = 60_000;
const MINUTES_TO_TELL_STAFF = 2;
const MINUTES_TO_SEND = 10;
const MINUTES_TO_PRINT = 10;
const MINUTES_WITHOUT_GOOD_TURN = 15;
const FAILING_ATTEMPTS = 3;
export const REDIS_MEMORY_BYTES = 512 * 1024 ** 2;

const FULLEST_DISK = 0.8;
const FULLEST_MEMORY = 0.9;
const PIECES = 3;

const UNSENT_STATES: readonly MessageState[] = [
    MessageState.Open,
    MessageState.Sending,
];
const WAITING_PRINTS: readonly JobState[] = [
    JobState.Queued,
    JobState.Claimed,
    JobState.Submitting,
];

const ONLY_ON_A_SERVER: readonly ShopPart[] = [
    ShopPart.Copies,
    ShopPart.Memory,
];

const MemoryOfPostgres = z.tuple([
    z.object({ share: z.coerce.number().nullable() }),
]);

const MovedOrder = z.object({ old_id: z.union([z.string(), z.number()]) });

type Check = (scope: MedusaContainer) => Promise<boolean>;

let mollieWasGoodAt = 0;

async function isDatabaseGood(scope: MedusaContainer): Promise<boolean> {
    await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw('select 1');
    return true;
}

async function isRedisGood(): Promise<boolean> {
    await withRedis((redis) => redis.ping());
    return true;
}

async function doesWorkerRun(): Promise<boolean> {
    return (await withRedis((redis) => redis.get(WORKER_STATE))) !== null;
}

function isMenuGood({ dishes }: Menu): boolean {
    return dishes.some(({ priceCents }) => priceCents !== null);
}

async function isPriceGood(
    scope: MedusaContainer,
    { dishes }: Menu,
): Promise<boolean> {
    const dish = dishes.find(({ priceCents }) => priceCents !== null);
    if (!dish || dish.priceCents === null) {
        return false;
    }
    const [{ depositMode }, points, rates] = await Promise.all([
        readSettings(SettingGroup.Ordering),
        readSettings(SettingGroup.Points),
        scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .readRates(dayOf(new Date())),
    ]);
    const { goodsCents, total } = calculateAmounts({
        depositMode,
        discountsAsAdded: [],
        lines: [
            {
                choices: [],
                depositCents: 0,
                dishCents: dish.priceCents,
                dishId: dish.id,
                lineId: dish.id,
                packageKey: null,
                pieces: PIECES,
                vatRate: rates.low,
            },
        ],
        packages: [],
        points: readPointsRules(points),
    });
    return (
        goodsCents === PIECES * dish.priceCents &&
        total.netCents === goodsCents
    );
}

async function isMollieGood(): Promise<boolean> {
    if (Date.now() - mollieWasGoodAt < KEEP_MOLLIE_MS) {
        return true;
    }
    const answer = await readMethods();
    const isGood =
        answer.result === MollieResult.Done && answer.value.length > 0;
    if (isGood) {
        mollieWasGoodAt = Date.now();
    }
    return isGood;
}

async function areOrdersTold(scope: MedusaContainer): Promise<boolean> {
    const now = new Date();
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                received_at: {
                    $gte: subDays(now, 1),
                    $lt: subMinutes(now, MINUTES_TO_TELL_STAFF),
                },
            },
            { select: ['order_id'] },
        );
    const orderIds = records.map((record) => record.order_id);
    if (orderIds.length === 0) {
        return true;
    }
    const subjectOf = (id: string) =>
        subjectText({ id, type: SubjectType.Order });
    const [messages, cards] = await Promise.all([
        scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
            {
                kind: ALERT_MAILS[AlertKind.OrderNew],
                state: MessageState.Sent,
                subject: orderIds.map(subjectOf),
            },
            { select: ['subject'] },
        ),
        scope
            .resolve<TelegramService>(TELEGRAM_MODULE)
            .listTelegramCards({ order_id: orderIds }, { select: ['order_id'] }),
    ]);
    const mailed = new Set(messages.map(({ subject }) => subject));
    const carded = new Set(cards.map((card) => card.order_id));
    const untold = orderIds.filter(
        (id) => !mailed.has(subjectOf(id)) && !carded.has(id),
    );
    if (untold.length === 0) {
        return true;
    }
    const orders = await scope
        .resolve(Modules.ORDER)
        .listOrders({ id: untold }, { select: ['id', 'metadata'] });
    return (
        orders.length === untold.length &&
        orders.every(({ metadata }) => MovedOrder.safeParse(metadata).success)
    );
}

async function isWithoutSms(): Promise<boolean> {
    const key = await readKey(SettingGroup.Keys, 'birdKey');
    return !key.ok && key.reason === KeyFault.Missing;
}

async function areMessagesSent(scope: MedusaContainer): Promise<boolean> {
    const withoutSms = await isWithoutSms();
    const stuck = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                $or: [
                    { attempts: { $gte: FAILING_ATTEMPTS } },
                    {
                        due_at: {
                            $lt: subMinutes(new Date(), MINUTES_TO_SEND),
                        },
                    },
                ],
                state: UNSENT_STATES,
                ...(withoutSms && { channel: { $ne: MessageChannel.Sms } }),
            },
            { select: ['id'], take: 1 },
        );
    return stuck.length === 0;
}

async function arePrintsDone(scope: MedusaContainer): Promise<boolean> {
    const now = new Date();
    const waiting = await scope
        .resolve<PrintingService>(PRINTING_MODULE)
        .listPrintJobs(
            {
                $or: [
                    { state: JobState.Uncertain },
                    {
                        state: WAITING_PRINTS,
                        updated_at: { $lt: subMinutes(now, MINUTES_TO_PRINT) },
                    },
                ],
                created_at: { $gte: subDays(now, 1) },
            },
            { select: ['id'], take: 1 },
        );
    return waiting.length === 0;
}

async function areJobsGood(scope: MedusaContainer): Promise<boolean> {
    const [runs, jobs] = await Promise.all([
        scope.resolve<SystemService>(SYSTEM_MODULE).lastJobRuns(),
        loadJobs(),
    ]);
    const tooLongAgo = subMinutes(new Date(), MINUTES_WITHOUT_GOOD_TURN);
    return jobs.every(({ config: { name } }) => {
        const ofJob = runs.filter(({ job }) => job === name);
        const good = ofJob.find(({ complete }) => complete);
        const failed = ofJob.find(
            ({ complete, finished_at }) => !complete && finished_at !== null,
        );
        const isFailing =
            failed !== undefined &&
            (good === undefined ||
                (good.started_at < failed.started_at &&
                    good.started_at < tooLongAgo));
        return !isFailing;
    });
}

async function areCopiesGood(scope: MedusaContainer): Promise<boolean> {
    const { changes, copies } = await readBackupState(scope);
    return (
        changes.good &&
        copies !== null &&
        copies.day >= addDays(dayOf(new Date()), -1) &&
        copies.copy.good &&
        copies.photos.good &&
        copies.restoreTest.good
    );
}

async function isDiskGood(): Promise<boolean> {
    const { bavail, blocks } = await statfs('/');
    return 1 - bavail / blocks < FULLEST_DISK;
}

async function isMemoryGood(): Promise<boolean> {
    const [programs, redisBytes, postgres] = await Promise.all([
        withRedis(readMemoryShares),
        withRedis(readRedisMemory),
        askMonitor(
            (database) => database`SELECT monitor.memory_share() AS share`,
        ),
    ]);
    const [{ share }] = MemoryOfPostgres.parse(postgres);
    return [...programs, redisBytes / REDIS_MEMORY_BYTES, share ?? 0].every(
        (used) => used < FULLEST_MEMORY,
    );
}

async function withinTime(work: Promise<boolean>): Promise<boolean> {
    const { promise, reject } = Promise.withResolvers<never>();
    const timer = setTimeout(
        () => reject(new Error('No answer in time')),
        LONGEST_ANSWER_MS,
    );
    try {
        return await Promise.race([work, promise]);
    } finally {
        clearTimeout(timer);
    }
}

function checksOf(scope: MedusaContainer): Readonly<Record<ShopPart, Check>> {
    let reading: Promise<Menu> | null = null;
    const menuOfNow = (): Promise<Menu> => (reading ??= readMenu(scope));
    return {
        [ShopPart.Copies]: areCopiesGood,
        [ShopPart.Database]: isDatabaseGood,
        [ShopPart.Disk]: isDiskGood,
        [ShopPart.Jobs]: areJobsGood,
        [ShopPart.Memory]: isMemoryGood,
        [ShopPart.Menu]: async () => isMenuGood(await menuOfNow()),
        [ShopPart.Messages]: areMessagesSent,
        [ShopPart.Mollie]: isMollieGood,
        [ShopPart.Orders]: areOrdersTold,
        [ShopPart.Price]: async () => isPriceGood(scope, await menuOfNow()),
        [ShopPart.Prints]: arePrintsDone,
        [ShopPart.Redis]: isRedisGood,
        [ShopPart.Worker]: doesWorkerRun,
    };
}

function hasPart(part: ShopPart): boolean {
    return !ONLY_ON_A_SERVER.includes(part) || readMode() !== ShopMode.Local;
}

export async function readShopState(
    scope: MedusaContainer,
    parts: readonly ShopPart[] = Object.values(ShopPart),
): Promise<ShopCheck> {
    const logger = scope.resolve(ContainerRegistrationKeys.LOGGER);
    const checks = checksOf(scope);
    const answers = await Promise.all(
        parts
            .filter(hasPart)
            .map(async (part): Promise<[ShopPart, PartCheck]> => {
                try {
                    const isGood = await withinTime(checks[part](scope));
                    return [part, isGood ? PartCheck.Good : PartCheck.NotGood];
                } catch (fault) {
                    logger.error(
                        `The check of ${part} failed: ${describeError(fault)}`,
                    );
                    return [part, PartCheck.NotGood];
                }
            }),
    );
    const isGood = answers.every(([, check]) => check === PartCheck.Good);
    return {
        parts: Object.fromEntries(answers),
        shop: isGood ? PartCheck.Good : PartCheck.NotGood,
    };
}
