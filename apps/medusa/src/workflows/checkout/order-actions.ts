import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    ChangeWayOfPayingInput,
    OrderView,
    PlacedOrder,
    RetryPaymentInput,
} from '@minomarkt/shared/shapes/order';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import {
    CancelCause,
    OrderState,
    type PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';

import { requireWayThatIsOn } from '../cart/set-details.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';
import { changeWayOfPaying } from '../payments/change-way-of-paying.ts';
import { retryPayment } from '../payments/retry-payment.ts';
import { askMollie } from '../payments/settle-payment.ts';
import { startPayment } from '../payments/start-payment.ts';
import { answerFor, isUnpaid } from '../payments/unpaid-order.ts';
import { readOrderRecord } from '../place/change-state.ts';
import { startCancel } from '../refunds/cancel-order.ts';

type WayBack = keyof Pick<OrderView['possible'], 'otherWay' | 'pay'>;

const CANCELLED: ReadonlySet<OrderState> = new Set([
    OrderState.CancelRequested,
    OrderState.Cancelled,
]);

async function requireOnline(method: PayMethod): Promise<void> {
    requireWayThatIsOn(
        { method, way: WayToPay.Online },
        await readSettings(SettingGroup.Ordering),
    );
}

async function wasPaidMeanwhile(
    scope: MedusaContainer,
    orderId: string,
    wayBack: WayBack,
): Promise<boolean> {
    const { state } = await readOrderRecord(scope, orderId);
    if (state !== OrderState.PaymentExpired) {
        return false;
    }
    await askMollie(scope, orderId);
    const order = await readCustomerOrder(scope, orderId);
    if (order.state !== OrderState.PaymentExpired) {
        return !isUnpaid(order.state);
    }
    const answer = order.possible[wayBack];
    return answer.possible
        ? false
        : throwProblem(answer.reason.code, answer.reason.values);
}

export async function payOrder(
    scope: MedusaContainer,
    input: RetryPaymentInput,
): Promise<PlacedOrder> {
    const { method, orderId } = input;
    await requireOnline(method);
    const { state, way_to_pay: way } = await readOrderRecord(scope, orderId);
    if (isUnpaid(state)) {
        return (await wasPaidMeanwhile(scope, orderId, 'pay'))
            ? answerFor(scope, orderId, null)
            : retryPayment(scope, input);
    }
    if (way === WayToPay.Cash) {
        return changeWayOfPaying(scope, { ...input, way: WayToPay.Online });
    }
    await askMollie(scope, orderId);
    const { result } = await startPayment(scope).run({ input });
    return answerFor(scope, orderId, result.payAddress);
}

export async function changeOrderWay(
    scope: MedusaContainer,
    input: ChangeWayOfPayingInput,
): Promise<PlacedOrder> {
    if (input.way === WayToPay.Online) {
        await requireOnline(input.method);
        return changeWayOfPaying(scope, input);
    }
    const { orderId } = input;
    return (await wasPaidMeanwhile(scope, orderId, 'otherWay'))
        ? answerFor(scope, orderId, null)
        : changeWayOfPaying(scope, input);
}

export async function cancelOwnOrder(
    scope: MedusaContainer,
    input: ActorInput & { readonly orderId: string },
): Promise<void> {
    const { state } = await readOrderRecord(scope, input.orderId);
    if (!CANCELLED.has(state)) {
        await startCancel(scope, {
            ...input,
            cause: CancelCause.Customer,
            reason: '',
        });
    }
}

export async function settleReturned(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    try {
        await askMollie(scope, orderId);
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.PaymentUnanswered) {
            throw error;
        }
    }
}
