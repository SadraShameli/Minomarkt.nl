import { repairOrders } from '@minomarkt/medusa/src/jobs/repair-orders';

import type { MoneyShop } from '../shop.ts';
import {
    type ActionToStop,
    KILLS_AT_ONCE,
    stopBeforeWrite,
} from '../stop-at.ts';
import { letTimePass } from '../watch.ts';

export const LONG_TEST = 3 * 60 * 60_000;

const MOST_WRITES = 400;
const TURNS_OF_THE_JOB = 2;
const MINUTES_BETWEEN_TURNS = 4;

export interface OrderToStop {
    readonly asked: ActionToStop;
    readonly orderId: string;
}

export interface StoppedCase<Order extends OrderToStop> {
    readonly check: (
        order: Order,
        runJob: () => Promise<void>,
    ) => Promise<void>;
    readonly make: () => Promise<Order>;
}

function messageOf(fault: unknown): string {
    return fault instanceof AggregateError
        ? [fault.message, ...fault.errors.map(messageOf)].join(' / ')
        : String(fault);
}

async function runJobTwice(shop: MoneyShop, orderId: string): Promise<void> {
    for (let turn = 0; turn < TURNS_OF_THE_JOB; turn += 1) {
        await letTimePass(shop, orderId, MINUTES_BETWEEN_TURNS);
        await repairOrders(shop.scope);
    }
}

export async function stopBeforeEveryWrite<Order extends OrderToStop>(
    shop: MoneyShop,
    { check, make }: StoppedCase<Order>,
): Promise<string[]> {
    const faults: string[] = [];
    let isPastTheLast = false;
    let kills = 0;
    let lastWrite = 0;

    async function stopOnce(write: number): Promise<void> {
        const order = await make();
        const name = await stopBeforeWrite(shop, order.asked, write);
        const isStopped = name !== null;
        if (isStopped) {
            kills += 1;
        } else {
            isPastTheLast = true;
        }
        try {
            await check(order, () => runJobTwice(shop, order.orderId));
        } catch (error) {
            const point = isStopped
                ? `Stopped before write ${write}, ${name}`
                : 'Not stopped';
            faults.push(`${point}: ${messageOf(error)}`);
        }
    }

    async function goOn(): Promise<void> {
        while (!isPastTheLast) {
            lastWrite += 1;
            if (lastWrite > MOST_WRITES) {
                throw new Error(
                    `The action writes more than ${MOST_WRITES} times.`,
                );
            }
            await stopOnce(lastWrite);
        }
    }

    await Promise.all(Array.from({ length: KILLS_AT_ONCE }, goOn));
    if (kills === 0) {
        throw new Error('The action was never stopped: no write was seen.');
    }
    return faults;
}
