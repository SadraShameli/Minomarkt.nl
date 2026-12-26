import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import {
    isWithoutConnection,
    readGoogleFault,
} from '../../lib/google/errors.ts';
import {
    fingerprintOf,
    type OutsideCopyRow,
    sendOutsideCopy,
    SendResult,
} from '../../lib/outside-copy.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import merchantCopy from '../../outside-copies/merchant.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';
import {
    type Merchant,
    openMerchant,
    readJudged,
} from './merchant-center.ts';
import {
    type DishesForGoogle,
    type DishForGoogle,
    readDishesForGoogle,
} from './read-products.ts';
import { isRemoved, MERCHANT, syncProduct } from './sync-product.ts';

const CALLS_AT_ONCE = 10;
const MOST_REFUSED_SHOWN = 50;
const DISAPPROVED = 'DISAPPROVED';
const SOME_DISH = 'Een gerecht';

export const CompareState = {
    Compared: 'compared',
    NotConnected: 'not_connected',
    Off: 'off',
} as const;

export type CompareState = (typeof CompareState)[keyof typeof CompareState];

export const Verdict = z.object({
    day: Day,
    refused: z.int().nonnegative(),
    shown: z.array(z.object({ name: z.string(), reason: z.string() })),
});

export type Verdict = z.infer<typeof Verdict>;

export type CompareResult =
    | {
          readonly done: number;
          readonly state: typeof CompareState.Compared;
          readonly verdict: Verdict | null;
          readonly waiting: number;
      }
    | {
          readonly state:
              | typeof CompareState.NotConnected
              | typeof CompareState.Off;
      };

interface CompareOptions {
    readonly dishIds?: readonly string[];
    readonly lastVerdict?: Verdict | null;
}

function readRows(scope: MedusaContainer): Promise<OutsideCopyRow[]> {
    return scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listOutsideCopies({ service: MERCHANT }, { take: null });
}

function fingerprintOfDish(dish: DishForGoogle): string | null {
    try {
        return fingerprintOf(dish.build());
    } catch {
        return null;
    }
}

function hasSame(dish: DishForGoogle, row: OutsideCopyRow): boolean {
    const isDue =
        row.next_attempt_at !== null && row.next_attempt_at <= new Date();
    const fingerprint = fingerprintOfDish(dish);
    return (
        !isDue && fingerprint !== null && row.fingerprint === fingerprint
    );
}

function findDifferent(
    { dishes }: DishesForGoogle,
    rows: readonly OutsideCopyRow[],
): string[] {
    const known = new Map(rows.map((row) => [row.subject, row]));
    const changed = [...dishes.values()].filter((dish) => {
        const row = known.get(dish.id);
        return row === undefined || (row.error === null && !hasSame(dish, row));
    });
    const gone = rows.filter(
        (row) =>
            row.error === null && !dishes.has(row.subject) && !isRemoved(row),
    );
    return [
        ...changed.map(({ id }) => id),
        ...gone.map(({ subject }) => subject),
    ];
}

async function inTurns<Item>(
    items: readonly Item[],
    work: (item: Item) => Promise<void>,
): Promise<void> {
    const waiting = [...items];
    const serve = async (): Promise<void> => {
        for (
            let item = waiting.shift();
            item !== undefined;
            item = waiting.shift()
        ) {
            await work(item);
        }
    };
    await Promise.all(Array.from({ length: CALLS_AT_ONCE }, serve));
}

async function tellFaults(
    scope: MedusaContainer,
    { dishes }: DishesForGoogle,
): Promise<void> {
    const failing = (await readRows(scope)).filter(
        ({ error, subject }) =>
            error !== null && dishes.get(subject)?.offerId !== null,
    );
    const [first] = failing.toSorted(
        (one, other) =>
            Number(one.failing_since) - Number(other.failing_since),
    );
    if (!first) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.GoogleFailed,
            subject: {
                event: new Date(first.failing_since ?? 0).toISOString(),
                id: MERCHANT,
                type: 'service',
            },
            values: {
                dish:
                    (failing.length === 1
                        ? dishes.get(first.subject)?.name
                        : undefined) ?? SOME_DISH,
            },
        },
    });
}

async function readVerdict(
    merchant: Merchant,
    { dishes }: DishesForGoogle,
): Promise<Verdict> {
    const names = new Map(
        [...dishes.values()].map(({ name, offerId }) => [offerId, name]),
    );
    const refused = (await readJudged(merchant)).flatMap(
        ({ offerId, productStatus: { itemLevelIssues } }) => {
            const name = names.get(offerId);
            const reasons = itemLevelIssues
                .filter(({ severity }) => severity === DISAPPROVED)
                .map(({ description }) => description);
            return name === undefined || reasons.length === 0
                ? []
                : [{ name, reason: [...new Set(reasons)].join(' ') }];
        },
    );
    return {
        day: dayOf(new Date()),
        refused: refused.length,
        shown: refused.slice(0, MOST_REFUSED_SHOWN),
    };
}

async function openOrSkip(
    scope: MedusaContainer,
): Promise<Merchant | typeof CompareState.NotConnected | null> {
    try {
        return await openMerchant(scope);
    } catch (error) {
        if (isWithoutConnection(readGoogleFault(error))) {
            return CompareState.NotConnected;
        }
        throw error;
    }
}

export async function compareProducts(
    scope: MedusaContainer,
    { dishIds, lastVerdict }: CompareOptions = {},
): Promise<CompareResult> {
    const merchant = await openOrSkip(scope);
    if (merchant === null) {
        return { state: CompareState.Off };
    }
    if (merchant === CompareState.NotConnected) {
        return { state: merchant };
    }
    const found = await readDishesForGoogle(scope);
    const counts = {
        [SendResult.Closed]: 0,
        [SendResult.Done]: 0,
        [SendResult.Waiting]: 0,
    };
    const sender = {
        ...merchantCopy,
        send: (_scope: MedusaContainer, dishId: string) =>
            syncProduct(scope, dishId, found),
    };
    await inTurns(
        dishIds ?? findDifferent(found, await readRows(scope)),
        async (dishId) => {
            counts[await sendOutsideCopy(scope, sender, dishId)] += 1;
        },
    );
    if (dishIds === undefined) {
        await tellFaults(scope, found);
    }
    const isJudged =
        lastVerdict === undefined || lastVerdict?.day === dayOf(new Date());
    return {
        done: counts[SendResult.Done],
        state: CompareState.Compared,
        verdict: isJudged
            ? (lastVerdict ?? null)
            : await readVerdict(merchant, found),
        waiting: counts[SendResult.Waiting],
    };
}
