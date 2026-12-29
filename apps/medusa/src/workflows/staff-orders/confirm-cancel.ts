import type { MedusaContainer } from '@medusajs/framework/types';
import { fromPerson, pickupText } from '@minomarkt/emails/lib/dutch';
import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { fullName } from '@minomarkt/emails/lib/values';
import { captureError } from '@minomarkt/observability/logger';
import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, type Cents, Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { CancelOrderInput, RefundWhat } from '@minomarkt/shared/shapes/refund';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    HistoryKind,
    OrderState,
    PaymentOutcome,
    RefundSource,
} from '@minomarkt/shared/values/order';
import {
    OPEN_REFUNDS,
    ORDER_STEPS,
} from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { pointsText } from '~/lib/count-text';
import { mapTogether } from '~/lib/do-each';
import { readProblem, throwProblem } from '~/lib/problem';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf, writeLog } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import { finishStoppedChange } from '~/workflows/orders/settle-difference';
import { orRefuse } from '~/workflows/orders/staff-step';
import { refuseOrder } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import { continueCancel, startCancel } from '~/workflows/refunds/cancel-order';
import {
    previewRefund,
    readPointsChange,
} from '~/workflows/refunds/preview-refund';

import { type MoneyBack, moneyBackText } from './change-text';
import {
    type Asker,
    askThenDo,
    Confirmed,
    orderLine,
    readConfirmed,
} from './confirmation';
import { findRecord } from './read/find-record';
import { readOrder } from './read/read-order';
import type { CustomerToCall } from './shapes';

const MOST_ORDERS = 50;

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
export type CancelOutcome = (typeof CancelOutcome)[keyof typeof CancelOutcome];

interface CancelledOrder {
    readonly leftCents: Cents;
    readonly number: string;
    readonly orderId: string;
    readonly outcome: CancelOutcome;
    readonly problem: ShopProblem | null;
}

export interface CancelAnswer extends CancelledOrder {
    readonly toCall: CustomerToCall | null;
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
    await finishStoppedChange(scope, orderId);
    const { state } = await findRecord(scope, orderId);
    const isPossible =
        state === OrderState.CancelRequested ||
        ORDER_STEPS[state].includes(OrderState.CancelRequested);
    if (isPossible && (seen === undefined || seen === state)) {
        return state;
    }
    return refuseOrder(
        scope,
        orderId,
        isPossible
            ? ProblemCode.ChangedMeanwhile
            : state === OrderState.Cancelled
              ? ProblemCode.AlreadyDone
              : ProblemCode.NotPossibleNow,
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

const NO_MESSAGE = 'De klant krijgt geen bericht. Bel de klant zelf.';

function lastUnpaidMessage({ history }: Pick<OrderForStaff, 'history'>) {
    return history
        .filter((entry) => entry.kind === HistoryKind.Message)
        .find(
            ({ message }) =>
                message === MessageKind.OrderUnpaid ||
                message === MessageKind.OrderCancelledSms,
        );
}

type OrderToTell = Pick<
    OrderForStaff,
    'history' | 'messagesBy' | 'receivedAt' | 'state'
>;

type KindsOn = Readonly<Partial<Record<MessageKind, boolean>>>;

export function messageText(order: OrderToTell, kinds: KindsOn): string {
    const { messagesBy, receivedAt, state } = order;
    if (messagesBy === null) {
        return NO_MESSAGE;
    }
    const told =
        state === OrderState.PaymentExpired
            ? lastUnpaidMessage(order)
            : undefined;
    if (told !== undefined) {
        return told.state === MessageState.Failed ||
            told.state === MessageState.NotNeeded
            ? NO_MESSAGE
            : 'De klant kreeg al bericht dat de bestelling niet is betaald.';
    }
    if (messagesBy === MessageChannel.Sms) {
        return kinds[MessageKind.OrderCancelledSms]
            ? 'De klant krijgt hierover een sms.'
            : NO_MESSAGE;
    }
    const mails =
        receivedAt === null
            ? [MessageKind.OrderUnpaid]
            : [MessageKind.OrderCancelled, MessageKind.OrderCancelledShort];
    return mails.some((kind) => kinds[kind])
        ? 'De klant krijgt hierover een e-mail.'
        : NO_MESSAGE;
}

export function customerToCall(
    order: OrderToTell & Pick<OrderForStaff, 'contact'>,
    kinds: KindsOn,
): CustomerToCall | null {
    const { contact } = order;
    return messageText(order, kinds) === NO_MESSAGE
        ? { name: fullName(contact), phone: contact.phone }
        : null;
}

export function callLines(
    orders: readonly (CustomerToCall & { readonly number: string })[],
): string[] {
    return orders.length === 0
        ? []
        : [
              orders.length === 1
                  ? 'Deze klant krijgt geen bericht. Bel de klant zelf:'
                  : 'Deze klanten krijgen geen bericht. Bel ze zelf:',
              ...orders.map(({ name, number, phone }) =>
                  [
                      `#${number}`,
                      fromPerson(name) || 'zonder naam',
                      phone || 'geen telefoonnummer',
                  ].join(' · '),
              ),
          ];
}

function backText({ back, order }: CancelFacts): string {
    if (back.length > 0) {
        return `Terug naar de klant: ${moneyBackText(back)}.`;
    }
    if (order.refunds.some(({ state }) => OPEN_REFUNDS.includes(state))) {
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
    const [{ kinds }, { pointsGivenBack }] = await Promise.all([
        readSettings(SettingGroup.Messages),
        readPointsChange(scope, id, 0, true),
    ]);
    const isWaiting = order.state === OrderState.CancelRequested;
    return [
        [
            `Bestelling #${number}`,
            fromPerson(fullName(contact)),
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
        messageText(order, kinds),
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
    await askThenDo(scope, asker, body, {
        action: StaffAction.OrderCancel,
        ask: async (wanted) => {
            const from = await orRefuse(
                scope,
                {
                    action: StaffAction.OrderCancel,
                    actor: actorOf(asker.person),
                    channel: asker.channel,
                    subject: orderId,
                },
                () => requireCancellable(scope, orderId, wanted.seenState),
            );
            const facts = await readFacts(scope, orderId);
            return askConfirmation(
                scope,
                asker.person,
                StaffAction.OrderCancel,
                {
                    from,
                    key: crypto.randomUUID(),
                    orderId,
                    reason: wanted.reason,
                },
                await linesOfOne(scope, facts),
                {
                    orders: { count: 1, refundCents: facts.backCents },
                    subject: orderId,
                },
            );
        },
        carryOut: (stored) => carryOut(scope, asker, stored),
        isSame: (stored) => stored.orderId === orderId,
        stored: StoredCancel,
    });
    return readOrder(scope, orderId);
}

function isCancelling(outcome: CancelOutcome): boolean {
    return (
        outcome === CancelOutcome.Cancelled || outcome === CancelOutcome.Running
    );
}

async function readToCall(
    scope: MedusaContainer,
    { orderId, outcome }: CancelledOrder,
    from: OrderState | undefined,
): Promise<CustomerToCall | null> {
    if (from === undefined || !isCancelling(outcome)) {
        return null;
    }
    const [order, { kinds }] = await Promise.all([
        readOrder(scope, orderId),
        readSettings(SettingGroup.Messages),
    ]);
    return customerToCall({ ...order, state: from }, kinds);
}

async function carryOutOne(
    scope: MedusaContainer,
    asker: Asker,
    { number, ...cancel }: StoredCancel & { readonly number: string },
): Promise<CancelledOrder> {
    const { orderId } = cancel;
    let problem: ShopProblem | null = null;
    let isFault = false;
    try {
        await carryOut(scope, asker, cancel);
    } catch (error) {
        problem = readProblem(error);
        if (problem === null) {
            isFault = true;
            captureError(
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
): Promise<CancelledOrder[]> {
    const answers: CancelledOrder[] = [];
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

async function askMany(
    scope: MedusaContainer,
    { channel, person }: Asker,
    { orders, reason: text }: Exclude<CancelManyBody, Confirmed>,
): Promise<never> {
    const looked = await mapTogether(
        orders,
        async ({
            orderId,
            seenState: seen,
        }): Promise<(CancelFacts & AskedCancel) | string> => {
            try {
                const from = await requireCancellable(scope, orderId, seen);
                return { ...(await readFacts(scope, orderId)), from, orderId };
            } catch (error) {
                if (readProblem(error) === null) {
                    throw error;
                }
                const { visible_number: number } = await findRecord(
                    scope,
                    orderId,
                );
                return `#${number}`;
            }
        },
    );
    const facts = looked.filter((one) => typeof one !== 'string');
    const skipped = looked.filter((one) => typeof one === 'string');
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
    const { kinds } = await readSettings(SettingGroup.Messages);
    const toCall = facts.flatMap(({ order }) => {
        const customer = customerToCall(order, kinds);
        return customer === null ? [] : [{ ...customer, number: order.number }];
    });
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderCancelMany,
        {
            key: crypto.randomUUID(),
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
            ...callLines(toCall),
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
            orders: answers
                .filter(({ outcome }) => isCancelling(outcome))
                .map(({ orderId }) => orderId),
            refundCents: answers.reduce(
                (sum, answer, place) =>
                    isCancelling(answer.outcome)
                        ? sum + (before[place]?.leftToRefundCents ?? 0)
                        : sum,
                0,
            ),
            skipped: answers
                .filter(({ outcome }) => !isCancelling(outcome))
                .map(({ orderId }) => orderId),
        },
        key: stored.key,
        person: actorOf(asker.person),
        result: ActionResult.Done,
        subject: null,
    });
    return Promise.all(
        answers.map(async (answer, place) => ({
            ...answer,
            toCall: await readToCall(scope, answer, stored.orders[place]?.from),
        })),
    );
}
