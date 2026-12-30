'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { ActionInput, Cents, Id } from '@minomarkt/shared/shapes/basics';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { getLocale, getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { PassedFor, passMessages } from '~/components/messages/pass-messages';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import { refusalForOther } from '~/features/account/server/own';
import { refusalText } from '~/features/cart/cart-texts';
import {
    keepCart,
    readCartOfVisitor,
} from '~/features/cart/server/cart-cookie';
import { redirect } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import {
    askReviewQuestion,
    cancelOrder,
    changeWayOfPaying,
    reopenCart,
    retryPayment,
    settlePayment,
} from '~/server/shop';

import { AskedOrder, privateAddress } from './order-address';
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
    expectedOpenCents: Cents,
    method: z.enum(PayMethod).nullable(),
    order: AskedOrder,
});
export type SentPayment = z.infer<typeof SentPayment>;

const SentPress = ActionInput.extend({
    order: AskedOrder,
    owner: Id.nullable(),
});

export type PaymentAnswer =
    { readonly next: string } | { readonly problem: ShopProblem } | null;

async function refused(problem: ShopProblem): Promise<PressAnswer> {
    const [t, words] = await Promise.all([
        getTranslations('order'),
        readShopWords(),
    ]);
    return afterRefusal(problem, t, words);
}

async function refusedForOther(owner: Id | null): Promise<PressAnswer | null> {
    const refusal = await refusalForOther(owner);
    return (
        refusal && {
            after: AfterPress.Stay,
            isUnknown: refusal.code === ProblemCode.Busy,
            text: refusalText(refusal, await readShopWords()),
        }
    );
}

export async function claimReviewQuestion(sent: AskedOrder): Promise<boolean> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return false;
    }
    const answer = await askReviewQuestion(order.data);
    return !isProblem(answer) && answer.ask;
}

export async function reportPaymentRedirect(sent: AskedOrder): Promise<void> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return;
    }
    const answer = await settlePayment(order.data, true);
    if (isProblem(answer)) {
        throw new Error('Could not report a blocked payment redirect');
    }
}

export async function submitPayment(sent: SentPayment): Promise<PaymentAnswer> {
    const input = SentPayment.safeParse(sent);
    if (!input.success) {
        return null;
    }
    const { cardToken, expectedOpenCents, key, method, order } = input.data;
    const answer = await (method === null
        ? changeWayOfPaying(order, { key, way: WayToPay.Cash })
        : retryPayment(order, { cardToken, expectedOpenCents, key, method }));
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
    const { key, order, owner } = press.data;
    const other = await refusedForOther(owner);
    if (other !== null) {
        return other;
    }
    const visitor = await readCartOfVisitor();
    const answer = await reopenCart(order, {
        cancelsOrder: true,
        cartId: visitor?.id ?? null,
        key,
    });
    if (isProblem(answer)) {
        return refused(answer);
    }
    if (!('cartId' in answer)) {
        return LOOK_AGAIN;
    }
    await keepCart(answer.cartId, answer.cart);
    const t = await getTranslations('order.press');
    await passMessages(
        [{ kind: 'info', text: t('changed') }],
        PassedFor.NextVisit,
    );
    return { after: AfterPress.ToCart };
}

export async function submitCancel(sent: OrderPress): Promise<PressAnswer> {
    const press = SentPress.safeParse(sent);
    if (!press.success) {
        return LOOK_AGAIN;
    }
    const { key, order, owner } = press.data;
    const other = await refusedForOther(owner);
    if (other !== null) {
        return other;
    }
    const answer = await cancelOrder(order, { key });
    return isProblem(answer) ? refused(answer) : LOOK_AGAIN;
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
        owner: readText(sent, 'owner') || null,
    };
}

export async function changeWithoutScripts(
    _before: PressAnswer | null,
    sent: FormData,
): Promise<PressAnswer> {
    const answer = await submitChange(newPress(sent));
    return answer.after === AfterPress.ToCart
        ? redirect({ href: routes.cart, locale: await getLocale() })
        : answer;
}

export async function cancelWithoutScripts(
    _before: PressAnswer | null,
    sent: FormData,
): Promise<PressAnswer> {
    return submitCancel(newPress(sent));
}
