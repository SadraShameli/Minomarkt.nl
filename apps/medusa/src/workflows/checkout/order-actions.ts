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
import { CANCELLED_STATES } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';
import { requireWayThatIsOn } from '~/workflows/cart/set-details';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { beginPayment } from '~/workflows/payments/begin-payment';
import { changeWayOfPaying } from '~/workflows/payments/change-way-of-paying';
import { checkPaymentReturn } from '~/workflows/payments/checkout-warning';
import { retryPayment } from '~/workflows/payments/retry-payment';
import { askMollie } from '~/workflows/payments/settle-payment';
import { answerFor, isUnpaid } from '~/workflows/payments/unpaid-order';
import { readOrderRecord } from '~/workflows/place/change-state';
import { startCancel } from '~/workflows/refunds/cancel-order';

type WayBack = keyof Pick<OrderView['possible'], 'otherWay' | 'pay'>;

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
    const payAddress = await beginPayment(scope, input);
    return answerFor(scope, orderId, payAddress);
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
    if (!CANCELLED_STATES.includes(state)) {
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
    redirectFailed = false,
): Promise<void> {
    const returnedAt = Date.now();
    if (!redirectFailed) {
        try {
            await askMollie(scope, orderId);
        } catch (error) {
            if (readProblem(error)?.code !== ProblemCode.PaymentUnanswered) {
                throw error;
            }
            return;
        }
    }
    await checkPaymentReturn(scope, orderId, redirectFailed, returnedAt);
}
