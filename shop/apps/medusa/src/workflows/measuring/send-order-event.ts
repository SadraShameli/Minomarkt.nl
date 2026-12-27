import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { toEuros } from '@minomarkt/money';
import { PaymentType } from '@minomarkt/shared/shapes/measuring';
import {
    OrderState,
    PaymentPurpose,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';

import { fingerprintOf } from '../../lib/outside-copy.ts';
import {
    AdConsent,
    GoogleFault,
    LONGEST_TEXT,
    type OrderEvent,
    OrderEventName,
    readFault,
    SHOP_CURRENCY,
    SHORTEST_ENGAGEMENT_MS,
} from '../../modules/google-analytics/schemas.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { OtherWay, wayPaid } from '../reports/read/order-facts.ts';
import {
    EventAnswer,
    type EventResult,
    isTooOld,
    type KeptMeasuring,
    type OrderRecordRow,
    readKeptMeasuring,
    readRecord,
    wasSent,
} from './measured-orders.ts';
import { orderItems, readGoogleIds, readPaidOrder } from './order-items.ts';

const PAYMENT_START_MINUTES = 5;
const MICROS_PER_MS = 1000;

const PAYMENT_TYPES: Readonly<Record<PayMethod, PaymentType>> = {
    [PayMethod.Ideal]: PaymentType.Ideal,
    [PayMethod.CreditCard]: PaymentType.CreditCard,
    [PayMethod.Bancontact]: PaymentType.Bancontact,
    [PayMethod.ApplePay]: PaymentType.ApplePay,
    [PayMethod.PayPal]: PaymentType.PayPal,
};

const FAULT_ANSWERS = {
    [GoogleFault.Off]: EventAnswer.Later,
    [GoogleFault.TryAgain]: EventAnswer.TryAgain,
    [GoogleFault.Wrong]: EventAnswer.Wrong,
} as const satisfies Readonly<Record<GoogleFault, EventAnswer>>;

export interface OrderEventInput {
    readonly event: OrderEventName;
    readonly orderId: string;
}

type Prepared =
    | { readonly event: OrderEvent; readonly result: null }
    | { readonly event: null; readonly result: EventResult };

export function orderEventSubject({
    event,
    orderId,
}: OrderEventInput): string {
    return `${orderId}:${event}`;
}

export function canBeCounted(measuring: KeptMeasuring): boolean {
    return measuring.clientId !== null;
}

function momentOf(
    { picked_up_at, placed_at, state }: OrderRecordRow,
    event: OrderEventName,
): Date | null {
    if (event === OrderEventName.OrderPlaced) {
        return new Date(placed_at);
    }
    return state === OrderState.PickedUp && picked_up_at !== null
        ? new Date(picked_up_at)
        : null;
}

async function readPaymentType(
    scope: MedusaContainer,
    record: OrderRecordRow,
): Promise<PaymentType | null> {
    const { order_id } = record;
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [attempts, cash] = await Promise.all([
        payments.listMolliePayments(
            { order_id, purpose: PaymentPurpose.Order },
            { order: { attempt: 'DESC' } },
        ),
        payments.listCashPayments({ order_id }),
    ]);
    if (wayPaid(record, { cash, online: attempts }) === OtherWay.Cash) {
        return PaymentType.Cash;
    }
    const chosen =
        attempts.find(({ state }) => state === PaymentState.Paid) ??
        attempts[0];
    return chosen?.method ? PAYMENT_TYPES[chosen.method] : null;
}

function withoutEvent(
    answer: typeof EventAnswer.Later | typeof EventAnswer.Never,
): Prepared {
    return { event: null, result: { answer } };
}

function eurosOf(cents: number): number {
    return Number(toEuros(cents));
}

export async function prepareOrderEvent(
    scope: MedusaContainer,
    input: OrderEventInput,
): Promise<Prepared> {
    const { event, orderId } = input;
    const copy = {
        service: OutsideCopyService.GoogleAnalytics,
        subject: orderEventSubject(input),
    };
    const record = await readRecord(scope, orderId);
    if (record === null) {
        return withoutEvent(EventAnswer.Never);
    }
    const measuring = readKeptMeasuring(record);
    const moment = momentOf(record, event);
    if (
        measuring === null ||
        measuring.clientId === null ||
        moment === null ||
        isTooOld(moment) ||
        (await wasSent(scope, copy))
    ) {
        return withoutEvent(EventAnswer.Never);
    }
    const { lines, totalCents } = await readPaidOrder(scope, orderId);
    if (lines.length === 0) {
        return withoutEvent(EventAnswer.Later);
    }
    const paymentType = await readPaymentType(scope, record);
    const isStarting = moment > subMinutes(new Date(), PAYMENT_START_MINUTES);
    if (paymentType === null && totalCents > 0 && isStarting) {
        return withoutEvent(EventAnswer.Later);
    }
    const adConsent = measuring.marketing
        ? AdConsent.Granted
        : AdConsent.Denied;
    const items = orderItems(lines, await readGoogleIds(scope, lines));
    return {
        result: null,
        event: {
            event,
            actor_id: measuring.clientId,
            properties: {
                timestamp_micros: moment.getTime() * MICROS_PER_MS,
                consent: {
                    ad_user_data: adConsent,
                    ad_personalization: adConsent,
                },
                params: {
                    transaction_id: String(record.visible_number),
                    currency: SHOP_CURRENCY,
                    value: eurosOf(totalCents),
                    ...(paymentType && { payment_type: paymentType }),
                    items: items.map((item) => ({
                        item_id: item.googleId,
                        item_name: item.name.slice(0, LONGEST_TEXT),
                        price: eurosOf(item.priceCents),
                        quantity: item.quantity,
                    })),
                    engagement_time_msec: SHORTEST_ENGAGEMENT_MS,
                    ...(measuring.sessionId && {
                        session_id: measuring.sessionId,
                    }),
                },
            },
        },
    };
}

export async function trackOrderEvent(
    scope: MedusaContainer,
    { event, result }: Prepared,
): Promise<EventResult> {
    if (event === null) {
        return result;
    }
    try {
        await scope.resolve(Modules.ANALYTICS).getProvider().track(event);
    } catch (error) {
        const thrown = readFault(error);
        if (thrown === null) {
            throw error;
        }
        return { answer: FAULT_ANSWERS[thrown.fault], status: thrown.status };
    }
    return { answer: EventAnswer.Sent, fingerprint: fingerprintOf(event) };
}

const prepareOrderEventStep = createStep(
    'prepare-order-event',
    async (input: OrderEventInput, { container }) =>
        new StepResponse(await prepareOrderEvent(container, input)),
);

const trackOrderEventStep = createStep(
    'track-order-event',
    async (prepared: Prepared, { container }) =>
        new StepResponse(await trackOrderEvent(container, prepared)),
);

export const sendOrderEvent = createWorkflow(
    'send-order-event',
    (input: WorkflowData<OrderEventInput>) =>
        new WorkflowResponse(
            trackOrderEventStep(prepareOrderEventStep(input)),
        ),
);
