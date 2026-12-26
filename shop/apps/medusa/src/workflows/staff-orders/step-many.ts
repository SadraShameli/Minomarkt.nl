import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import type { ShopProblem } from '@minomarkt/shared/problems';
import { ActionKey } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { readProblem } from '../../lib/problem.ts';
import { StepKind } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { askConfirmation } from '../../modules/staff/access/confirm.ts';
import { actorOf, writeLog } from '../../modules/staff/access/log.ts';
import {
    handOverTogether,
    requireReadyForToday,
} from '../orders/hand-over.ts';
import { requireTimePassed } from '../orders/not-picked-up.ts';
import { readAllowedStep } from '../place/change-state.ts';
import {
    type Asker,
    Confirmed,
    orderLine,
    readConfirmed,
} from './confirmation.ts';
import { readInShort } from './read/order-in-short.ts';
import { type SeveralAnswer, SkippedOrder } from './shapes.ts';
import { SeenOrder, takeStep } from './staff-steps.ts';

export const MOST_ORDERS = 50;

const Orders = z
    .array(SeenOrder)
    .min(1)
    .max(MOST_ORDERS)
    .refine(
        (orders) =>
            new Set(orders.map(({ orderId }) => orderId)).size ===
            orders.length,
    );

const StepOfMany = z.enum([
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.NotPickedUp,
]);
type StepOfMany = z.infer<typeof StepOfMany>;

export const StepManyBody = z.union([
    Confirmed,
    z.strictObject({ orders: Orders, to: StepOfMany }),
]);
export type StepManyBody = z.infer<typeof StepManyBody>;

export const HandOverBody = z.union([
    Confirmed,
    z.strictObject({ orders: Orders }),
]);
export type HandOverBody = z.infer<typeof HandOverBody>;

const AgreedOrders = z.object({
    key: ActionKey,
    orders: Orders,
    skipped: z.array(SkippedOrder),
});
type AgreedOrders = z.infer<typeof AgreedOrders>;

const AgreedSteps = AgreedOrders.extend({ to: StepOfMany });

interface Several {
    readonly action: StaffAction;
    readonly check: (order: SeenOrder) => Promise<unknown>;
    readonly content?: Readonly<Record<string, unknown>>;
    readonly title: (count: string) => string;
}

async function readOrders(
    scope: MedusaContainer,
    orders: readonly SeenOrder[],
): Promise<ReadonlyMap<string, OrderInShort>> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({
            order_id: orders.map(({ orderId }) => orderId),
        });
    const known = await readInShort(scope, records);
    return new Map(known.map((order) => [order.id, order]));
}

async function problemOf(
    work: () => Promise<unknown>,
): Promise<ShopProblem | null | undefined> {
    try {
        await work();
        return undefined;
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            captureException(
                new Error('A step for one of several orders stopped', {
                    cause: error,
                }),
            );
        }
        return problem;
    }
}

async function eachOrder(
    known: ReadonlyMap<string, OrderInShort>,
    orders: readonly SeenOrder[],
    work: (order: SeenOrder) => Promise<unknown>,
): Promise<SeveralAnswer> {
    const answer: SeveralAnswer = { done: [], skipped: [] };
    for (const order of orders) {
        const { orderId } = order;
        const problem = await problemOf(() => work(order));
        if (problem === undefined) {
            answer.done.push(orderId);
        } else {
            const number = known.get(orderId)?.number ?? '';
            answer.skipped.push({ number, orderId, problem });
        }
    }
    return answer;
}

function lineOf(order: OrderInShort): string {
    return order.toCollectCents > 0
        ? `${orderLine(order)} · nog te ontvangen ${amountText(order.toCollectCents)}, contant`
        : orderLine(order);
}

function countText(count: number): string {
    return count === 1 ? '1 bestelling' : `${count} bestellingen`;
}

async function askSeveral(
    scope: MedusaContainer,
    { person }: Asker,
    orders: readonly SeenOrder[],
    { action, check, content = {}, title }: Several,
): Promise<SeveralAnswer> {
    const known = await readOrders(scope, orders);
    const checked = await eachOrder(known, orders, check);
    if (checked.done.length === 0) {
        return checked;
    }
    const wanted = orders.filter(({ orderId }) =>
        checked.done.includes(orderId),
    );
    const agreed: AgreedOrders = {
        key: randomUUID(),
        orders: wanted,
        skipped: checked.skipped,
    };
    return askConfirmation(
        scope,
        person,
        action,
        { ...content, ...agreed },
        [
            title(countText(wanted.length)),
            ...wanted.flatMap(({ orderId }) => {
                const order = known.get(orderId);
                return order ? [lineOf(order)] : [];
            }),
            ...(checked.skipped.length === 0
                ? []
                : [
                      `Kan nu niet en wordt overgeslagen: ${checked.skipped
                          .map(({ number }) => `#${number}`)
                          .join(', ')}.`,
                  ]),
        ],
        { subject: null },
    );
}

function askToStep(
    scope: MedusaContainer,
    asker: Asker,
    orders: readonly SeenOrder[],
    to: StepOfMany,
): Promise<SeveralAnswer> {
    return askSeveral(scope, asker, orders, {
        action: StaffAction.OrderStepMany,
        check: async (order) => {
            await readAllowedStep(scope, {
                ...order,
                kind: StepKind.Forward,
                to,
            });
            if (to === OrderState.NotPickedUp) {
                await requireTimePassed(scope, order.orderId);
            }
        },
        content: { to },
        title: (count) => `${count} op ‘${ORDER_STATE_NAMES[to]}’ zetten:`,
    });
}

export function askToHandOver(
    scope: MedusaContainer,
    asker: Asker,
    orders: readonly SeenOrder[],
): Promise<SeveralAnswer> {
    return askSeveral(scope, asker, orders, {
        action: StaffAction.OrderHandOverMany,
        check: async (order) => {
            await readAllowedStep(scope, {
                ...order,
                kind: StepKind.Forward,
                to: OrderState.PickedUp,
            });
            await requireReadyForToday(scope, order.orderId);
        },
        title: (count) => `${count} als opgehaald markeren:`,
    });
}

export async function stepMany(
    scope: MedusaContainer,
    asker: Asker,
    body: StepManyBody,
): Promise<SeveralAnswer> {
    if (!('confirmation' in body)) {
        return askToStep(scope, asker, body.orders, body.to);
    }
    const action = StaffAction.OrderStepMany;
    const { key, orders, skipped, to } = await readConfirmed(
        scope,
        asker,
        action,
        body,
        AgreedSteps,
    );
    const actor = actorOf(asker.person);
    const { channel } = asker;
    const taken = await eachOrder(
        await readOrders(scope, orders),
        orders,
        (order) =>
            takeStep(scope, to, {
                ...order,
                actor,
                channel,
                key: `${key}:${order.orderId}`,
            }),
    );
    const answer: SeveralAnswer = {
        done: taken.done,
        skipped: [...skipped, ...taken.skipped],
    };
    await writeLog(scope, {
        action,
        channel,
        details: {
            orders: answer.done,
            skipped: answer.skipped.map(({ orderId }) => orderId),
            to,
        },
        key,
        person: actor,
        result: ActionResult.Done,
        subject: null,
    });
    return answer;
}

export async function carryOutHandOver(
    scope: MedusaContainer,
    { channel, person }: Asker,
    content: unknown,
): Promise<SeveralAnswer> {
    const { key, orders, skipped } = AgreedOrders.parse(content);
    const known = await readOrders(scope, orders);
    const answers = await handOverTogether(scope, {
        actor: actorOf(person),
        channel,
        key,
        orders,
    });
    return {
        done: answers.flatMap(({ isDone, orderId }) =>
            isDone ? [orderId] : [],
        ),
        skipped: [
            ...skipped,
            ...answers.flatMap(({ isDone, orderId, problem }) =>
                isDone
                    ? []
                    : [
                          {
                              number: known.get(orderId)?.number ?? '',
                              orderId,
                              problem,
                          },
                      ],
            ),
        ],
    };
}

export async function handOverMany(
    scope: MedusaContainer,
    asker: Asker,
    body: HandOverBody,
): Promise<SeveralAnswer> {
    if (!('confirmation' in body)) {
        return askToHandOver(scope, asker, body.orders);
    }
    return carryOutHandOver(
        scope,
        asker,
        await readConfirmed(
            scope,
            asker,
            StaffAction.OrderHandOverMany,
            body,
            AgreedOrders,
        ),
    );
}
