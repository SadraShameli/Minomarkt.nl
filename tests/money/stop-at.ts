import path from 'node:path';

import { Id } from '@minomarkt/shared/shapes/basics';
import {
    ChangeContactInput,
    ChangeOrderInput,
    CorrectStepInput,
    DelayOrderInput,
    MoveOrderInput,
    OrderStepInput,
} from '@minomarkt/shared/shapes/order';
import {
    CancelOrderInput,
    RefundByHandInput,
    RefundOrderInput,
} from '@minomarkt/shared/shapes/refund';
import { RedisClient } from 'bun';
import { z } from 'zod';

import { freeLocks } from '../integration/databases.ts';
import { SHOP_FOLDER } from '../integration/places.ts';
import type { MoneyShop } from './shop.ts';

const PROGRAM = path.join(SHOP_FOLDER, 'tests/money/stopped-program.ts');

const MOST_WORDS = 2000;

const MOST_KILLS_AT_ONCE = 8;

export const KILLS_AT_ONCE = z.coerce
    .number()
    .int()
    .min(1)
    .max(MOST_KILLS_AT_ONCE)
    .default(1)
    .parse(process.env.KILLS_AT_ONCE);

export const StoppedAction = {
    CancelOrder: 'cancel-order',
    ChangeContact: 'change-contact',
    ChangeOrder: 'change-order',
    CorrectStep: 'correct-step',
    DelayOrder: 'delay-order',
    FinishStopped: 'finish-stopped',
    MakeReady: 'make-ready',
    MoveOrder: 'move-order',
    RefundByHand: 'refund-by-hand',
    RefundOrder: 'refund-order',
} as const;
export type StoppedAction = (typeof StoppedAction)[keyof typeof StoppedAction];

const ActionToStop = z.discriminatedUnion('action', [
    z.object({
        action: z.literal(StoppedAction.CancelOrder),
        input: CancelOrderInput,
    }),
    z.object({
        action: z.literal(StoppedAction.ChangeContact),
        input: ChangeContactInput,
    }),
    z.object({
        action: z.literal(StoppedAction.ChangeOrder),
        input: ChangeOrderInput,
    }),
    z.object({
        action: z.literal(StoppedAction.CorrectStep),
        input: CorrectStepInput,
    }),
    z.object({
        action: z.literal(StoppedAction.DelayOrder),
        input: DelayOrderInput,
    }),
    z.object({
        action: z.literal(StoppedAction.FinishStopped),
        input: z.object({ orderId: Id }),
    }),
    z.object({
        action: z.literal(StoppedAction.MakeReady),
        input: OrderStepInput,
    }),
    z.object({
        action: z.literal(StoppedAction.MoveOrder),
        input: MoveOrderInput,
    }),
    z.object({
        action: z.literal(StoppedAction.RefundByHand),
        input: RefundByHandInput,
    }),
    z.object({
        action: z.literal(StoppedAction.RefundOrder),
        input: RefundOrderInput,
    }),
]);
export type ActionToStop = z.infer<typeof ActionToStop>;

const ModuleCall = z.object({ call: z.string(), service: z.string() });

const CallPoint = z.object({
    after: ModuleCall.extend({ times: z.int().positive() }).nullable(),
    before: ModuleCall,
});
export type CallPoint = z.infer<typeof CallPoint>;

const WritePoint = z.object({ write: z.int().positive() });

const StopPoint = z.union([CallPoint, WritePoint]);
type StopPoint = z.infer<typeof StopPoint>;

export const StoppedProgram = z.object({
    asked: ActionToStop,
    point: StopPoint,
    settings: z.record(z.string(), z.string()),
});
type StoppedProgram = z.infer<typeof StoppedProgram>;

interface EndOfProgram {
    readonly isStopped: boolean;
    readonly said: string;
}

async function freeOrderLock(
    redisAddress: string,
    orderId: string,
): Promise<void> {
    const redis = new RedisClient(redisAddress);
    try {
        await redis.del(`medusa_lock:${orderId}`);
    } finally {
        redis.close();
    }
}

async function runUntil(
    { started: { settings } }: MoneyShop,
    asked: ActionToStop,
    point: StopPoint,
): Promise<EndOfProgram> {
    const given: StoppedProgram = { asked, point, settings: { ...settings } };
    const program = Bun.spawn(['bun', '--bun', PROGRAM], {
        cwd: SHOP_FOLDER,
        stderr: 'pipe',
        stdin: new Blob([JSON.stringify(given)]),
        stdout: 'ignore',
    });
    const [said] = await Promise.all([
        new Response(program.stderr).text(),
        program.exited,
    ]);
    const redisAddress = settings.REDIS_URL ?? '';
    await (KILLS_AT_ONCE === 1
        ? freeLocks(redisAddress)
        : freeOrderLock(redisAddress, asked.input.orderId));
    const isStopped = program.signalCode === 'SIGKILL';
    if (!isStopped && program.exitCode !== 0) {
        throw new Error(
            `The action "${asked.action}" failed by itself. The program said: ${said.slice(-MOST_WORDS)}`,
        );
    }
    return { isStopped, said };
}

export async function stopActionAt(
    shop: MoneyShop,
    asked: ActionToStop,
    point: CallPoint,
): Promise<void> {
    const { isStopped, said } = await runUntil(shop, asked, point);
    if (!isStopped) {
        throw new Error(
            `The action "${asked.action}" was not stopped at ${point.before.service}.${point.before.call}. The program said: ${said.slice(-MOST_WORDS)}`,
        );
    }
}

export async function stopBeforeWrite(
    shop: MoneyShop,
    asked: ActionToStop,
    write: number,
): Promise<string | null> {
    const { isStopped, said } = await runUntil(shop, asked, { write });
    return isStopped ? (said.trim().split('\n').at(-1) ?? '') : null;
}
