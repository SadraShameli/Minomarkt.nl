import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { fullName } from '@minomarkt/emails/lib/values';
import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import {
    ActionKey,
    type Cents,
    Id,
} from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    CancelOrderInput,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    OrderState,
    PaymentOutcome,
    RefundSource,
    RefundState,
} from '@minomarkt/shared/values/order';
import { ORDER_STEPS } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import { pointsText } from '../../lib/count-text.ts';
import { readProblem, throwProblem } from '../../lib/problem.ts';
import { readLastChange } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { askConfirmation } from '../../modules/staff/access/confirm.ts';
import { actorOf, writeLog } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { isSmsOn } from '../../modules/system/settings/services-on.ts';
import { orRefuse } from '../orders/staff-step.ts';
import { finishBeforeAction } from '../payments/stopped-work.ts';
import { readStateOfNow } from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { continueCancel, startCancel } from '../refunds/cancel-order.ts';
import {
    previewRefund,
    readPointsChange,
} from '../refunds/preview-refund.ts';
import {
    type Asker,
    Confirmed,
    orderLine,
    readConfirmed,
} from './confirmation.ts';
import { findRecord } from './read/find-record.ts';
import { readOrder } from './read/read-order.ts';
import { type MoneyBack, moneyBackText } from './refund-text.ts';

const MOST_ORDERS = 50;

const ON_THE_WAY: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

const { reason, seenState } = CancelOrderInput.shape;

export const CancelBody = z.union([
    Confirmed,
    z.strictObject({ reason: reason.default(''), seenState }),
]);
export type CancelBody = z.infer<typeof CancelBody>;

const OrdersToCancel = z
    .array(z.strictObject({ orderId: Id, seenState }))
    .min(1)
    .max(MOST_ORDERS)
    .refine(
        (orders) =>
            new Set(orders.map(({ orderId }) => orderId)).size ===
            orders.length,
    );

export const CancelManyBody = z.union([
    Confirmed,
    z.strictObject({ orders: OrdersToCancel, reason: reason.default('') }),
]);
export type CancelManyBody = z.infer<typeof CancelManyBody>;

const AskedCancel = z.strictObject({
    from: z.enum(OrderState),
    orderId: Id,
});
type AskedCancel = z.infer<typeof AskedCancel>;

const StoredCancel = AskedCancel.extend({ key: ActionKey, reason });
type StoredCancel = z.infer<typeof StoredCancel>;

const StoredCancels = z.strictObject({
    key: ActionKey,
    orders: z.array(AskedCancel.extend({ number: z.string() })),
    reason,
});

export const CancelOutcome = {
    Cancelled: 'cancelled',
    Running: 'running',
    Skipped: 'skipped',
    Failed: 'failed',
} as const;
export type CancelOutcome =
    (typeof CancelOutcome)[keyof typeof CancelOutcome];

export interface CancelAnswer {
    readonly leftCents: Cents;
    readonly number: string;
    readonly orderId: string;
    readonly outcome: CancelOutcome;
    readonly problem: ShopProblem | null;
}

interface CancelFacts {
    readonly back: readonly MoneyBack[];
    readonly backCents: Cents;
    readonly order: OrderForStaff;
}

async function requireCancellable(
    scope: MedusaContainer,
    orderId: string,
    seen: OrderState | undefined,
): Promise<OrderState> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    await finishBeforeAction(scope, orderId);
    const { state } = await findRecord(scope, orderId);
    const isPossible =
        state === OrderState.CancelRequested ||
        ORDER_STEPS[state].includes(OrderState.CancelRequested);
    if (isPossible && (seen === undefined || seen === state)) {
        return state;
    }
    const code = isPossible
        ? ProblemCode.ChangedMeanwhile
        : state === OrderState.Cancelled
          ? ProblemCode.AlreadyDone
          : ProblemCode.NotPossibleNow;
    return throwProblem(
        code,
        await readStateOfNow(
            scope,
            state,
            await readLastChange(orders, orderId),
        ),
    );
}

async function readFacts(
    scope: MedusaContainer,
    orderId: string,
): Promise<CancelFacts> {
    const order = await readOrder(scope, orderId);
    if (order.leftToRefundCents === 0) {
        return { back: [], backCents: 0, order };
    }
    const preview = await previewRefund(scope, {
        orderId,
        target: { what: RefundWhat.All },
    });
    return {
        back: preview.payments,
        backCents: preview.amountCents,
        order,
    };
}

export function paidText({
    method,
    openCents,
    paidCents,
    payments,
}: Pick<
    OrderForStaff,
    'method' | 'openCents' | 'paidCents' | 'payments'
>): string {
    if (paidCents === 0) {
        return openCents === 0 ? 'niets te betalen' : 'nog niet betaald';
    }
    const isOnline = payments.some(
        ({ outcome }) => outcome === PaymentOutcome.Booked,
    );
    return isOnline && method !== null
        ? `betaald via ${PAY_METHOD_NAMES[method]}`
        : 'betaald in de winkel';
}

export function messageText(
    {
        contact: { email },
        receivedAt,
        state,
    }: Pick<OrderForStaff, 'contact' | 'receivedAt' | 'state'>,
    kinds: Readonly<Partial<Record<MessageKind, boolean>>>,
    isSmsOn: boolean,
): string {
    if (state === OrderState.PaymentExpired) {
        return 'De klant kreeg al bericht dat de bestelling niet is betaald.';
    }
    const mails =
        receivedAt === null
            ? [MessageKind.OrderUnpaid]
            : [MessageKind.OrderCancelled, MessageKind.OrderCancelledShort];
    if (email !== null && mails.some((kind) => kinds[kind])) {
        return 'De klant krijgt hierover een e-mail.';
    }
    return email === null && isSmsOn && kinds[MessageKind.OrderCancelledSms]
        ? 'De klant krijgt hierover een sms.'
        : 'De klant krijgt geen bericht. Bel de klant zelf.';
}

function backText({ back, order }: CancelFacts): string {
    if (back.length > 0) {
        return `Terug naar de klant: ${moneyBackText(back)}.`;
    }
    if (order.refunds.some(({ state }) => ON_THE_WAY.includes(state))) {
        return 'De terugbetaling is al aangevraagd en nog onderweg.';
    }
    return order.paidCents === 0
        ? 'Er is niets betaald, dus er volgt geen terugbetaling.'
        : 'Er is niets meer terug te betalen.';
}

async function linesOfOne(
    scope: MedusaContainer,
    facts: CancelFacts,
): Promise<string[]> {
    const { order } = facts;
    const { amounts, contact, id, number, pickup } = order;
    const [{ kinds }, maySms, { pointsGivenBack }] = await Promise.all([
        readSettings(SettingGroup.Messages),
        isSmsOn(),
        readPointsChange(scope, id, 0, true),
    ]);
    const isWaiting = order.state === OrderState.CancelRequested;
    return [
        [
            `Bestelling #${number}`,
            fullName(contact),
            ...(pickup === null ? [] : [pickupText(pickup)]),
        ]
            .filter((part) => part !== '')
            .join(' · '),
        `${amountText(amounts.total.netCents)}, ${paidText(order)}.`,
        'De bestelling krijgt de status ‘Geannuleerd’.',
        backText(facts),
        ...(pointsGivenBack === 0
            ? []
            : [`De klant krijgt ${pointsText(pointsGivenBack)} terug.`]),
        ...(isWaiting || amounts.coupons.length === 0
            ? []
            : ['De kortingscode kan opnieuw worden gebruikt.']),
        ...(isWaiting || pickup === null
            ? []
            : ['De afhaalplaats komt weer vrij.']),
        messageText(order, kinds, maySms),
        'Je kunt dit niet terugdraaien.',
    ];
}

async function goOnCancelling(
    scope: MedusaContainer,
    { channel, person }: Asker,
    { from, key, orderId, reason: text }: StoredCancel,
): Promise<void> {
    const actor = actorOf(person);
    await orRefuse(
        scope,
        {
            action: StaffAction.OrderCancel,
            actor,
            channel,
            subject: orderId,
        },
        async () => {
            await requireCancellable(scope, orderId, from);
            const { leftToRefundCents } = await readOrderMoney(scope, orderId);
            await continueCancel(scope, orderId, {
                person: { id: person.id, name: person.name },
                reason: text,
                source: RefundSource.Staff,
            });
            await writeLog(scope, {
                action: StaffAction.OrderCancel,
                channel,
                details: {
                    cause: CancelCause.Staff,
                    from,
                    refundCents: leftToRefundCents,
                },
                key,
                person: actor,
                result: ActionResult.Done,
                subject: orderId,
            });
        },
    );
}

export async function tryCancellingAgain(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    key: ActionKey,
): Promise<OrderForStaff> {
    await goOnCancelling(scope, asker, {
        from: OrderState.CancelRequested,
        key,
        orderId,
        reason: '',
    });
    return readOrder(scope, orderId);
}

async function carryOut(
    scope: MedusaContainer,
    asker: Asker,
    cancel: StoredCancel,
): Promise<void> {
    if (cancel.from === OrderState.CancelRequested) {
        await goOnCancelling(scope, asker, cancel);
        return;
    }
    const { from, key, orderId, reason: text } = cancel;
    await startCancel(scope, {
        actor: actorOf(asker.person),
        cause: CancelCause.Staff,
        channel: asker.channel,
        key,
        orderId,
        reason: text,
        seenState: from,
    });
}

export async function startCancelling(
    scope: MedusaContainer,
    asker: Asker,
    orderId: string,
    body: CancelBody,
): Promise<OrderForStaff> {
    if ('confirmation' in body) {
        const cancel = await readConfirmed(
            scope,
            asker,
            StaffAction.OrderCancel,
            body,
            StoredCancel,
        );
        if (cancel.orderId !== orderId) {
            throwProblem(ProblemCode.NotFound, {});
        }
        await carryOut(scope, asker, cancel);
        return readOrder(scope, orderId);
    }
    const from = await orRefuse(
        scope,
        {
            action: StaffAction.OrderCancel,
            actor: actorOf(asker.person),
            channel: asker.channel,
            subject: orderId,
        },
        () => requireCancellable(scope, orderId, body.seenState),
    );
    const facts = await readFacts(scope, orderId);
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.OrderCancel,
        { from, key: randomUUID(), orderId, reason: body.reason },
        await linesOfOne(scope, facts),
        {
            orders: { count: 1, refundCents: facts.backCents },
            subject: orderId,
        },
    );
}

async function carryOutOne(
    scope: MedusaContainer,
    asker: Asker,
    { number, ...cancel }: StoredCancel & { readonly number: string },
): Promise<CancelAnswer> {
    const { orderId } = cancel;
    let problem: ShopProblem | null = null;
    let isFault = false;
    try {
        await carryOut(scope, asker, cancel);
    } catch (error) {
        problem = readProblem(error);
        if (problem === null) {
            isFault = true;
            captureException(
                new Error('One of several cancels stopped', { cause: error }),
            );
        }
    }
    const [{ state }, { leftToRefundCents }] = await Promise.all([
        findRecord(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    const outcomeOf = (): CancelOutcome => {
        if (problem !== null) {
            return CancelOutcome.Skipped;
        }
        if (state === OrderState.Cancelled) {
            return CancelOutcome.Cancelled;
        }
        return state === OrderState.CancelRequested && !isFault
            ? CancelOutcome.Running
            : CancelOutcome.Failed;
    };
    return {
        leftCents: leftToRefundCents,
        number,
        orderId,
        outcome: outcomeOf(),
        problem,
    };
}

async function carryOutMany(
    scope: MedusaContainer,
    asker: Asker,
    { key, orders, reason: text }: z.infer<typeof StoredCancels>,
): Promise<CancelAnswer[]> {
    const answers: CancelAnswer[] = [];
    for (const order of orders) {
        answers.push(
            await carryOutOne(scope, asker, {
                ...order,
                key: `${key}:${order.orderId}`,
                reason: text,
            }),
        );
    }
    return answers;
}

function isDone({ outcome }: CancelAnswer): boolean {
    return (
        outcome === CancelOutcome.Cancelled ||
        outcome === CancelOutcome.Running
    );
}

async function askMany(
    scope: MedusaContainer,
    { channel, person }: Asker,
    { orders, reason: text }: Exclude<CancelManyBody, Confirmed>,
): Promise<never> {
    const facts: (CancelFacts & AskedCancel)[] = [];
    const skipped: string[] = [];
    for (const { orderId, seenState: seen } of orders) {
        try {
            const from = await requireCancellable(scope, orderId, seen);
            facts.push({ ...(await readFacts(scope, orderId)), from, orderId });
        } catch (error) {
            if (readProblem(error) === null) {
                throw error;
            }
            const { visible_number: number } = await findRecord(
                scope,
                orderId,
            );
            skipped.push(`#${number}`);
        }
    }
    if (facts.length === 0) {
        await orRefuse(
            scope,
            {
                action: StaffAction.OrderCancelMany,
                actor: actorOf(person),
                channel,
                subject: null,
            },
            async () =>
                throwProblem(ProblemCode.NotPossibleNow, {
                    at: null,
                    person: null,
                    state: null,
                }),
        );
    }
    const refundCents = facts.reduce(
        (sum, { backCents }) => sum + backCents,
        0,
    );
    const back = facts.flatMap((one) => one.back);
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderCancelMany,
        {
            key: randomUUID(),
            orders: facts.map(({ from, order, orderId }) => ({
                from,
                number: order.number,
                orderId,
            })),
            reason: text,
        },
        [
            facts.length === 1
                ? '1 bestelling annuleren.'
                : `${facts.length} bestellingen annuleren.`,
            refundCents === 0
                ? 'Er gaat geen geld terug.'
                : `In totaal ${amountText(refundCents)} terug: ${moneyBackText(back)}.`,
            ...facts.map(({ back: own, order }) =>
                [
                    orderLine({ ...order, name: fullName(order.contact) }),
                    own.length === 0 ? 'geen geld terug' : moneyBackText(own),
                ].join(' · '),
            ),
            ...(skipped.length === 0
                ? []
                : [
                      `Deze kunnen niet meer worden geannuleerd en worden overgeslagen: ${skipped.join(', ')}.`,
                  ]),
            'Je kunt dit niet terugdraaien.',
        ],
        { orders: { count: facts.length, refundCents }, subject: null },
    );
}

export async function startCancellingMany(
    scope: MedusaContainer,
    asker: Asker,
    body: CancelManyBody,
): Promise<CancelAnswer[]> {
    if (!('confirmation' in body)) {
        return askMany(scope, asker, body);
    }
    const stored = await readConfirmed(
        scope,
        asker,
        StaffAction.OrderCancelMany,
        body,
        StoredCancels,
    );
    const before = await Promise.all(
        stored.orders.map(({ orderId }) => readOrderMoney(scope, orderId)),
    );
    const answers = await carryOutMany(scope, asker, stored);
    await writeLog(scope, {
        action: StaffAction.OrderCancelMany,
        channel: asker.channel,
        details: {
            orders: answers.filter(isDone).map(({ orderId }) => orderId),
            refundCents: answers.reduce(
                (sum, answer, place) =>
                    isDone(answer)
                        ? sum + (before[place]?.leftToRefundCents ?? 0)
                        : sum,
                0,
            ),
            skipped: answers
                .filter((answer) => !isDone(answer))
                .map(({ orderId }) => orderId),
        },
        key: stored.key,
        person: actorOf(asker.person),
        result: ActionResult.Done,
        subject: null,
    });
    return answers;
}

export async function pointToCancelButton(
    scope: MedusaContainer,
    { person }: Asker,
    orderId: string,
): Promise<never> {
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderCancel,
        { orderId },
        [
            'Hier is nog niets geannuleerd.',
            'Gebruik op de bestelling de knop ‘Bestelling annuleren…’.',
        ],
        { subject: `medusa:${orderId}` },
    );
}
