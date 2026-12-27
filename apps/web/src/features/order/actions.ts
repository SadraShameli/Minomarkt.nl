'use server';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { ActionInput, isProblem } from '@minomarkt/shared/shapes/answers';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { redirect } from 'next/navigation';
import * as z from 'zod';

import {
    keepCart,
    readCartOfVisitor,
} from '~/features/cart/server/cart-cookie';
import {
    askReviewQuestion,
    askWithdrawal,
    cancelOrder,
    changeWayOfPaying,
    reopenCart,
    retryPayment,
} from '~/server/shop';

import { AskedOrder, privateAddress } from './order-address';
import { isShown, readShownOrder, type ShownOrder } from './order-shown';
import { whereToPay } from './pay/pay-address';
import {
    AfterPress,
    afterRefusal,
    LOOK_AGAIN,
    type PressAnswer,
} from './press-answer';
import type { OrderPress } from './use-order-press';

const LONGEST_TOKEN = 500;

const SentPayment = ActionInput.extend({
    cardToken: z.string().min(1).max(LONGEST_TOKEN).nullable(),
    method: z.enum(PayMethod).nullable(),
    order: AskedOrder,
});
export type SentPayment = z.infer<typeof SentPayment>;

const SentPress = ActionInput.extend({ order: AskedOrder });

export type PaymentAnswer =
    { readonly next: string } | { readonly problem: ShopProblem } | null;

export async function claimReviewQuestion(sent: AskedOrder): Promise<boolean> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return false;
    }
    const answer = await askReviewQuestion(order.data);
    return !isProblem(answer) && answer.ask;
}

export async function submitPayment(sent: SentPayment): Promise<PaymentAnswer> {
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
    return { next: whereToPay(answer) };
}

export async function submitChange(sent: OrderPress): Promise<PressAnswer> {
    const press = SentPress.safeParse(sent);
    if (!press.success) {
        return LOOK_AGAIN;
    }
    const { key, order } = press.data;
    const visitor = await readCartOfVisitor();
    const answer = await reopenCart(order, {
        cancelsOrder: true,
        cartId: visitor?.id ?? null,
        key,
    });
    if (isProblem(answer)) {
        return afterRefusal(answer);
    }
    if (!('cartId' in answer)) {
        return LOOK_AGAIN;
    }
    await keepCart(answer.cartId, answer.cart);
    return { after: AfterPress.ToCart };
}

export async function submitCancel(sent: OrderPress): Promise<PressAnswer> {
    const press = SentPress.safeParse(sent);
    if (!press.success) {
        return LOOK_AGAIN;
    }
    const { key, order } = press.data;
    const answer = await cancelOrder(order, { key });
    return isProblem(answer) ? afterRefusal(answer) : LOOK_AGAIN;
}

export async function submitWithdrawal(sent: OrderPress): Promise<PressAnswer> {
    const press = SentPress.safeParse(sent);
    if (!press.success) {
        return LOOK_AGAIN;
    }
    const { key, order } = press.data;
    const answer = await askWithdrawal(order, { key });
    return isProblem(answer) ? afterRefusal(answer) : LOOK_AGAIN;
}

function readText(sent: FormData, name: string): string {
    const value = sent.get(name);
    return typeof value === 'string' ? value : '';
}

function newPress(sent: FormData): OrderPress {
    return {
        key: crypto.randomUUID(),
        order: {
            key: readText(sent, 'key') || null,
            number: readText(sent, 'number'),
        },
    };
}

export async function changeWithoutScripts(
    _before: PressAnswer | null,
    sent: FormData,
): Promise<PressAnswer> {
    const answer = await submitChange(newPress(sent));
    return answer.after === AfterPress.ToCart ? redirect('/cart/') : answer;
}

export async function cancelWithoutScripts(
    _before: PressAnswer | null,
    sent: FormData,
): Promise<PressAnswer> {
    return submitCancel(newPress(sent));
}

export async function withdrawWithoutScripts(
    _before: PressAnswer | null,
    sent: FormData,
): Promise<PressAnswer> {
    return submitWithdrawal(newPress(sent));
}

export async function askOrder(sent: AskedOrder): Promise<ShownOrder | null> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return null;
    }
    const answer = await readShownOrder(order.data, { isReturning: false });
    return isShown(answer) ? answer : null;
}
