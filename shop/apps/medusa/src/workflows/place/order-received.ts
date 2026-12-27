import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    StepResponse,
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { CouponUseState, OrderState } from '@minomarkt/shared/values/order';
import type { Channel } from '@minomarkt/shared/values/people';

import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import { readRecord, StepKind } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import { findPaidBefore } from '../../modules/orders/paid-before.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { type OrderAlert, raiseOrderAlerts } from '../orders/alerts.ts';
import {
    queueConfirmation,
    readMessageOrderStep,
} from '../orders/order-messages.ts';
import {
    type OrderPointsInput,
    settleOrderPoints,
} from '../orders/order-points.ts';
import {
    readCustomerOf,
    readOrderPoints,
} from '../orders/read-order-points.ts';
import { changeState, checkState } from './change-state.ts';
import { keepReviewRefusal } from './keep-review-refusal.ts';
import { readFirstSale, writeAmountRows } from './write-amount-rows.ts';

export interface OrderReceivedInput {
    readonly orderId: string;
    readonly actor: Actor;
    readonly channel: Channel;
    readonly paidAfterHold: boolean;
}

export interface OrderWaitingInput
    extends Omit<OrderReceivedInput, 'paidAfterHold'> {
    readonly holdUntil: Date | Moment;
}

interface HeldRow {
    readonly id: string;
    readonly holdUntil: Date | Moment | null;
}

interface KeptHolds {
    readonly booking: HeldRow;
    readonly coupons: readonly HeldRow[];
}

function dateOf(moment: Date | Moment | null): Date | null {
    return moment === null ? null : new Date(moment);
}

async function putHoldsBack(
    scope: MedusaContainer,
    { booking, coupons }: KeptHolds,
): Promise<void> {
    await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .updatePickupBookings({
            id: booking.id,
            hold_until: dateOf(booking.holdUntil),
        });
    await scope.resolve<CouponsService>(COUPONS_MODULE).updateCouponUses(
        coupons.map(({ holdUntil, id }) => ({
            id,
            state: CouponUseState.Held,
            hold_until: dateOf(holdUntil),
        })),
    );
}

const keepHolds = createStep(
    'keep-holds',
    async ({ orderId }: { orderId: string }, { container }) => {
        const pickup = container.resolve<PickupService>(PICKUP_MODULE);
        const coupons = container.resolve<CouponsService>(COUPONS_MODULE);
        const held = await coupons.listCouponUses({
            order_id: orderId,
            state: CouponUseState.Held,
        });
        const [before] = await pickup.listPickupBookings(
            { order_id: orderId },
            { order: { created_at: 'DESC' }, take: 1 },
        );
        const booking = await pickup.keep(container, { orderId });
        if (!before || booking?.id !== before.id) {
            throw new Error(`Order ${orderId} holds no pickup place.`);
        }
        const kept: KeptHolds = {
            booking: { id: before.id, holdUntil: before.hold_until },
            coupons: held.map((use) => ({
                id: use.id,
                holdUntil: use.hold_until,
            })),
        };
        try {
            for (const use of held) {
                await coupons.use(container, {
                    promotionId: use.promotion_id,
                    orderId,
                });
            }
        } catch (error) {
            await putHoldsBack(container, kept);
            throw error;
        }
        return new StepResponse(kept.booking.id, kept);
    },
    async (kept, { container }) => {
        if (kept) {
            await putHoldsBack(container, kept);
        }
    },
);

const readPointsStep = createStep(
    'read-points-of-received-order',
    async (
        { orderId, paidAfterHold }: OrderReceivedInput,
        { container },
    ) => {
        const input: OrderPointsInput = await readOrderPoints(
            container,
            orderId,
            paidAfterHold ? PointsCause.LatePayment : PointsCause.Received,
            OrderState.Received,
        );
        return new StepResponse(input);
    },
);

async function hasWelcomeOffer(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const coupons = scope.resolve<CouponsService>(COUPONS_MODULE);
    const uses = await coupons.listCouponUses({
        order_id: orderId,
        state: { $ne: CouponUseState.GivenBack },
    });
    const offers = await coupons.listCouponRules({
        promotion_id: uses.map((use) => use.promotion_id),
        welcome_offer: true,
    });
    return offers.length > 0;
}

function welcomeNote(numbers: readonly string[]): string {
    const orders = numbers.map((number) => `#${number}`).join(', ');
    return [
        'Let op: welkomstkorting op een extra bestelling.',
        `Deze klant heeft ook betaald voor bestelling ${orders}.`,
        'Er is niets geannuleerd; beslis zelf of je de korting laat staan.',
    ].join(' ');
}

const noteSecondWelcome = createStep(
    'note-second-welcome',
    async ({ orderId }: { orderId: string }, { container }) => {
        if (!(await hasWelcomeOffer(container, orderId))) {
            return new StepResponse<OrderAlert[], string | null>([], null);
        }
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const record = await readRecord(orders, orderId);
        const earlier = await findPaidBefore(container, {
            customerId: await readCustomerOf(container, orderId),
            emailKey: record.email_key,
            phoneKey: record.phone_key,
            exceptOrderId: orderId,
        });
        const last = earlier.at(-1);
        if (!last) {
            return new StepResponse<OrderAlert[], string | null>([], null);
        }
        const alert: OrderAlert = {
            kind: AlertKind.WelcomeTwice,
            subject: { type: SubjectType.Order, id: orderId },
            values: {
                orderId,
                number: String(record.visible_number),
                earlierNumber: last.number,
            },
        };
        const text = welcomeNote(earlier.map(({ number }) => number));
        const [known] = await orders.listOrderNotes(
            { order_id: orderId, text },
            { take: 1 },
        );
        const note = known
            ? null
            : await orders.createOrderNotes({ order_id: orderId, text });
        return new StepResponse<OrderAlert[], string | null>(
            [alert],
            note?.id ?? null,
        );
    },
    async (noteId, { container }) => {
        if (noteId) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .deleteOrderNotes(noteId);
        }
    },
);

export function orderReceived(input: WorkflowData<OrderReceivedInput>): void {
    const step = transform({ input }, ({ input: { orderId } }) => ({
        orderId,
        to: OrderState.Received,
        kind: StepKind.Forward,
        seenState: null,
    }));
    checkState(step);
    keepHolds({ orderId: input.orderId });
    keepReviewRefusal({ orderId: input.orderId });
    settleOrderPoints(readPointsStep(input));
    const welcome = noteSecondWelcome({ orderId: input.orderId });
    const order = readMessageOrderStep({
        orderId: input.orderId,
        state: OrderState.Received,
    });
    queueConfirmation(order);
    raiseOrderAlerts(
        transform({ order, welcome }, (given): OrderAlert[] => [
            {
                kind: AlertKind.OrderNew,
                subject: { type: SubjectType.Order, id: given.order.orderId },
                values: { order: given.order.shop },
            },
            ...given.welcome,
        ]),
    );
    emitEventStep({
        eventName: ShopEvent.OrderReceived,
        data: { orderId: input.orderId },
    });
    writeAmountRows([
        readFirstSale({
            orderId: input.orderId,
            paidAfterHold: input.paidAfterHold,
        }),
    ]);
    changeState(
        transform({ input, step }, (given) => ({
            ...given.step,
            actor: given.input.actor,
            channel: given.input.channel,
            cause: null,
            reason: null,
            holdUntil: null,
        })),
    );
}

export function orderWaiting(input: WorkflowData<OrderWaitingInput>): void {
    emitEventStep({
        eventName: ShopEvent.OrderWaiting,
        data: { orderId: input.orderId },
    }).config({ name: 'tell-order-waiting' });
    changeState(
        transform({ input }, ({ input: given }) => ({
            ...given,
            to: OrderState.WaitingForPayment,
            kind: StepKind.Forward,
            seenState: null,
            cause: null,
            reason: null,
        })),
    ).config({ name: 'change-state-to-waiting' });
}
