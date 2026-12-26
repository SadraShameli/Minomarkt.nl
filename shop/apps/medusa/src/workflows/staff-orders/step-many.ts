import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { ShopProblem } from '@minomarkt/shared/problems';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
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
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import { actorOf, writeLog } from '../../modules/staff/access/log.ts';
import { readAllowedStep } from '../place/change-state.ts';
import { readInShort } from './read/order-in-short.ts';
import { SeenOrder, StaffStep, takeStep } from './staff-steps.ts';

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

export const StepManyBody = z.union([
    z.strictObject({ confirmation: z.string().min(1).max(200) }),
    z.strictObject({ orders: Orders, to: StaffStep }),
]);
export type StepManyBody = z.infer<typeof StepManyBody>;

const SkippedOrder = z.object({
    number: z.string(),
    orderId: z.string(),
    problem: ShopProblem.nullable(),
});
export type SkippedOrder = z.infer<typeof SkippedOrder>;

const AgreedSteps = z.object({
    key: z.string(),
    orders: Orders,
    skipped: z.array(SkippedOrder),
    to: StaffStep,
});
type AgreedSteps = z.infer<typeof AgreedSteps>;

export interface SeveralAnswer {
    readonly done: readonly string[];
    readonly skipped: readonly SkippedOrder[];
}

async function readOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, OrderInShort>> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: [...orderIds] });
    const orders = await readInShort(scope, records);
    return new Map(orders.map((order) => [order.id, order]));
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
            captureException(error);
        }
        return problem;
    }
}

async function eachOrder(
    scope: MedusaContainer,
    orders: readonly SeenOrder[],
    work: (order: SeenOrder) => Promise<unknown>,
): Promise<SeveralAnswer> {
    const known = await readOrders(
        scope,
        orders.map(({ orderId }) => orderId),
    );
    const done: string[] = [];
    const skipped: SkippedOrder[] = [];
    for (const order of orders) {
        const { orderId } = order;
        const problem = await problemOf(() => work(order));
        if (problem === undefined) {
            done.push(orderId);
        } else {
            const number = known.get(orderId)?.number ?? '';
            skipped.push({ number, orderId, problem });
        }
    }
    return { done, skipped };
}

function lineOf({ name, number, pickup }: OrderInShort): string {
    return [
        `#${number}`,
        pickup === null ? 'zonder afhaaltijd' : pickupText(pickup),
        name || 'Verwijderd',
    ].join(', ');
}

async function askToStep(
    scope: MedusaContainer,
    person: StaffPerson,
    orders: readonly SeenOrder[],
    to: StaffStep,
): Promise<SeveralAnswer> {
    const checked = await eachOrder(scope, orders, ({ orderId, seenState }) =>
        readAllowedStep(scope, {
            kind: StepKind.Forward,
            orderId,
            seenState,
            to,
        }),
    );
    if (checked.done.length === 0) {
        return checked;
    }
    const wanted = orders.filter(({ orderId }) =>
        checked.done.includes(orderId),
    );
    const known = await readOrders(scope, checked.done);
    const count = wanted.length;
    const content: AgreedSteps = {
        key: randomUUID(),
        orders: wanted,
        skipped: [...checked.skipped],
        to,
    };
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderStepMany,
        { ...content },
        [
            `${count === 1 ? '1 bestelling' : `${count} bestellingen`} naar '${ORDER_STATE_NAMES[to]}':`,
            ...checked.done.flatMap((id) => {
                const order = known.get(id);
                return order ? [`${lineOf(order)}.`] : [];
            }),
            ...(checked.skipped.length === 0
                ? []
                : [
                      `Kan niet meer en wordt overgeslagen: ${checked.skipped
                          .map(({ number }) => `#${number}`)
                          .join(', ')}.`,
                  ]),
        ],
        { subject: null },
    );
}

async function carryOut(
    scope: MedusaContainer,
    person: StaffPerson,
    { key, orders, skipped: skippedBefore, to }: AgreedSteps,
): Promise<SeveralAnswer> {
    const actor = actorOf(person);
    const { done, skipped } = await eachOrder(scope, orders, ({ orderId, seenState }) =>
        takeStep(scope, to, {
            actor,
            channel: Channel.Dashboard,
            key: `${key}:${orderId}`,
            orderId,
            seenState,
        }),
    );
    const answer: SeveralAnswer = {
        done,
        skipped: [...skippedBefore, ...skipped],
    };
    await writeLog(scope, {
        action: StaffAction.OrderStepMany,
        channel: Channel.Dashboard,
        details: {
            orders: [...done],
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

export async function stepMany(
    scope: MedusaContainer,
    person: StaffPerson,
    body: StepManyBody,
): Promise<SeveralAnswer> {
    if (!('confirmation' in body)) {
        return askToStep(scope, person, body.orders, body.to);
    }
    const agreed = await useConfirmation(scope, person, body.confirmation, {
        action: StaffAction.OrderStepMany,
        channel: Channel.Dashboard,
    });
    return carryOut(scope, person, AgreedSteps.parse(agreed));
}
