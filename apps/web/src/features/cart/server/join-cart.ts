import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { CartSubject } from '@minomarkt/shared/values/order';

import { removedCouponText } from '~/components/problem-text/cart';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import { refusalText } from '~/features/cart/cart-texts';
import { joinCarts, makeCart } from '~/server/shop';

import {
    forgetCart,
    keepCart,
    keepToldCoupons,
    readCartId,
} from './cart-cookie';

type Ask = typeof makeCart;
type Asked = Awaited<ReturnType<Ask>>;

function isBusy(answer: Asked): boolean {
    return isProblem(answer) && answer.code === ProblemCode.Busy;
}

async function askTwice(ask: Ask): Promise<Asked> {
    const input = { key: crypto.randomUUID() };
    const answer = await ask(input);
    return isBusy(answer) ? ask(input) : answer;
}

async function askForCart(): Promise<Asked> {
    const guestCartId = await readCartId();
    if (guestCartId === null) {
        return askTwice(makeCart);
    }
    const joined = await askTwice((input) => joinCarts(guestCartId, input));
    const isGone =
        isProblem(joined) &&
        joined.cart === undefined &&
        (joined.code === ProblemCode.NotFound ||
            joined.code === ProblemCode.CartAlreadyOrdered);
    if (!isGone) {
        return joined;
    }
    await forgetCart();
    return askTwice(makeCart);
}

function lostCoupons({ changes }: CartView): CartView['changes'] {
    return changes.filter(({ subject }) => subject === CartSubject.Coupon);
}

export async function joinCart(): Promise<readonly string[]> {
    const answer = await askForCart();
    if (isProblem(answer)) {
        return [];
    }
    const { cart, cartId } = answer;
    if (cart.count > 0 || cart.welcome.remembered) {
        await keepCart(cartId, cart);
    }
    const lost = lostCoupons(cart);
    if (lost.length > 0) {
        await keepToldCoupons(lost.map(({ name }) => name));
    }
    const words = await readShopWords();
    return [
        ...lost.map(({ name, problem }) =>
            removedCouponText(name, problem, words),
        ),
        ...cart.problems.map((problem) => refusalText(problem, words)),
    ];
}
