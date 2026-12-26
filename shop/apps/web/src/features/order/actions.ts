'use server';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { ActionInput, isProblem } from '@minomarkt/shared/shapes/answers';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { goWithMessages } from '~/components/messages/pass-messages';
import {
    keepCart,
    readCartOfVisitor,
} from '~/features/cart/server/cart-cookie';
import {
    askReviewQuestion,
    askWithdrawal,
    cancelOrder,
    changeWayOfPaying,
    readOrder,
    reopenCart,
    retryPayment,
} from '~/server/shop';

import { AskedOrder, privateAddress } from './order-address';
import { isShown, readShownOrder, type ShownOrder } from './order-shown';
import { whereToPay } from './pay/pay-address';
import {
    AfterPress,
    afterRefusal,
    afterReopening,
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
    return { next: whereToPay(answer) };
}

export async function submitChange(sent: OrderPress): Promise<PressAnswer> {
    const press = SentPress.safeParse(sent);
    if (!press.success) {
        return LOOK_AGAIN;
    }
    const { key, order } = press.data;
    const [visitor, before] = await Promise.all([
        readCartOfVisitor(),
        readOrder(order),
    ]);
    const answer = await reopenCart(order, {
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
    return afterReopening(
        answer.cart,
        isProblem(before) ? 0 : before.amounts.pointsSpent,
    );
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

export async function submitWithdrawal(
    sent: OrderPress,
): Promise<PressAnswer> {
    const press = SentPress.safeParse(sent);
    if (!press.success) {
        return LOOK_AGAIN;
    }
    const { key, order } = press.data;
    const answer = await askWithdrawal(order, { key });
    return isProblem(answer) ? afterRefusal(answer) : LOOK_AGAIN;
}

function newPress(order: AskedOrder): OrderPress {
    return { key: crypto.randomUUID(), order };
}

export async function changeWithoutScripts(
    order: AskedOrder,
    _before: PressAnswer | null,
): Promise<PressAnswer> {
    const answer = await submitChange(newPress(order));
    return answer.after === AfterPress.ToCart
        ? goWithMessages('/cart/', answer.messages)
        : answer;
}

export async function cancelWithoutScripts(
    order: AskedOrder,
    _before: PressAnswer | null,
): Promise<PressAnswer> {
    return submitCancel(newPress(order));
}

export async function withdrawWithoutScripts(
    order: AskedOrder,
    _before: PressAnswer | null,
): Promise<PressAnswer> {
    return submitWithdrawal(newPress(order));
}
