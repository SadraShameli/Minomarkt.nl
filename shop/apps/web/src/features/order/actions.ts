'use server';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { ActionInput, isProblem } from '@minomarkt/shared/shapes/answers';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import {
    askReviewQuestion,
    changeWayOfPaying,
    retryPayment,
} from '~/server/shop';

import { AskedOrder, privateAddress } from './order-address';
import { isShown, readShownOrder, type ShownOrder } from './order-shown';
import { trustedPayAddress } from './pay/pay-address';

const LONGEST_TOKEN = 500;

const SentPayment = ActionInput.extend({
    cardToken: z.string().min(1).max(LONGEST_TOKEN).nullable(),
    method: z.enum(PayMethod).nullable(),
    order: AskedOrder,
});
export type SentPayment = z.infer<typeof SentPayment>;

export type PaymentAnswer =
    | { readonly next: string }
    | { readonly problem: ShopProblem }
    | null;

export async function askOrder(
    sent: AskedOrder,
): Promise<ShownOrder | null> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return null;
    }
    const answer = await readShownOrder(order.data, { isReturning: false });
    return isShown(answer) ? answer : null;
}

export async function claimReviewQuestion(
    sent: AskedOrder,
): Promise<boolean> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return false;
    }
    const answer = await askReviewQuestion(order.data);
    return !isProblem(answer) && answer.ask;
}

export async function submitPayment(
    sent: SentPayment,
): Promise<PaymentAnswer> {
    const input = SentPayment.safeParse(sent);
    if (!input.success) {
        return null;
    }
    const { cardToken, key, method, order } = input.data;
    const answer = await (method === null
        ? changeWayOfPaying(order, { key, way: WayToPay.Cash })
        : retryPayment(order, { cardToken, key, method }));
    if (isProblem(answer)) {
        const { cart: _, ...problem } = answer;
        return problem.code === ProblemCode.PaymentUnanswered
            ? { next: privateAddress(order) }
            : { problem };
    }
    const { payAddress } = answer;
    return {
        next:
            (payAddress && trustedPayAddress(payAddress)) ||
            privateAddress(order),
    };
}
