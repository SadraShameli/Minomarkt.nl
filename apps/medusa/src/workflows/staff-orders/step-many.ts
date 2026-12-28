import type { MedusaContainer } from '@medusajs/framework/types';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { captureError } from '@minomarkt/observability/logger';
import { amountText } from '@minomarkt/shared/amounts';
import { ActionKey } from '@minomarkt/shared/shapes/basics';
import type {
    OrderInShort,
    OrderStepInput,
} from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { mapTogether } from '~/lib/do-each';
import { readProblem } from '~/lib/problem';
import { StepKind } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf, writeLog } from '~/modules/staff/access/log';
import {
    handOverOne,
    requireReadyForToday,
} from '~/workflows/orders/hand-over';
import { requireTimePassed } from '~/workflows/orders/not-picked-up';
import { orRefuse } from '~/workflows/orders/staff-step';
import { readAllowedStep } from '~/workflows/place/change-state';

import {
    type Asker,
    Confirmed,
    orderLine,
    readConfirmed,
} from './confirmation';
import { readInShort } from './read/order-in-short';
import { type SeveralAnswer, SkippedOrder } from './shapes';
import { SeenOrder, takeStep } from './staff-steps';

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
            captureError(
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
    const answers = await mapTogether(orders, async (order) => ({
        orderId: order.orderId,
        problem: await problemOf(() => work(order)),
    }));
    return {
        done: answers.flatMap(({ orderId, problem }) =>
            problem === undefined ? [orderId] : [],
        ),
        skipped: answers.flatMap(({ orderId, problem }) =>
            problem === undefined
                ? []
                : [
                      {
                          number: known.get(orderId)?.number ?? '',
                          orderId,
                          problem,
                      },
                  ],
        ),
    };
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
        key: crypto.randomUUID(),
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

async function takeEach(
    scope: MedusaContainer,
    { channel, person }: Asker,
    { key, orders }: Pick<AgreedOrders, 'key' | 'orders'>,
    take: (input: OrderStepInput) => Promise<void>,
): Promise<SeveralAnswer> {
    return eachOrder(await readOrders(scope, orders), orders, (order) =>
        take({
            ...order,
            actor: actorOf(person),
            channel,
            key: `${key}:${order.orderId}`,
        }),
    );
}

function logLineOf(
    { channel, person }: Asker,
    key: ActionKey,
    { done, skipped }: SeveralAnswer,
) {
    return {
        channel,
        details: {
            orders: done,
            skipped: skipped.map(({ orderId }) => orderId),
        },
        key,
        person: actorOf(person),
        result: ActionResult.Done,
        subject: null,
    };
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
    const taken = await takeEach(scope, asker, { key, orders }, (input) =>
        takeStep(scope, to, input),
    );
    const answer = {
        done: taken.done,
        skipped: [...skipped, ...taken.skipped],
    };
    const line = logLineOf(asker, key, answer);
    await writeLog(scope, {
        ...line,
        action,
        details: { ...line.details, to },
    });
    return answer;
}

export async function carryOutHandOver(
    scope: MedusaContainer,
    asker: Asker,
    content: unknown,
): Promise<SeveralAnswer> {
    const { key, orders, skipped } = AgreedOrders.parse(content);
    const action = StaffAction.OrderHandOverMany;
    return orRefuse(
        scope,
        {
            action,
            actor: actorOf(asker.person),
            channel: asker.channel,
            subject: null,
        },
        async () => {
            const answer = await takeEach(
                scope,
                asker,
                { key, orders },
                (input) => handOverOne(scope, { ...input, together: true }),
            );
            await writeLog(scope, {
                ...logLineOf(asker, key, answer),
                action,
            });
            return {
                done: answer.done,
                skipped: [...skipped, ...answer.skipped],
            };
        },
    );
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
