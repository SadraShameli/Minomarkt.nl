import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import { refusalForOther } from '~/features/account/server/own';
import type { CartAnswer } from '~/features/cart/cart-answer';
import { Parameter } from '~/lib/parameters';
import { ownerOfPage } from '~/server/owner-of-page';
import {
    keepCartLonger,
    makeCart,
    type OrderAccess,
    reopenCart,
    type ShopAnswer,
} from '~/server/shop';

import { settleVisit } from './apply-visit';
import {
    type CartOfVisitor,
    endOf,
    endsSoon,
    forgetCart,
    keepCart,
    readCartOfVisitor,
} from './cart-cookie';
import { loadCart } from './load-cart';

interface MovedIds {
    readonly lineId: (id: Id) => Id;
    readonly packageKey: (key: Id) => Id;
}

export interface CartCall {
    readonly cancelsOrder?: boolean;
    readonly key: ActionKey;
    readonly keepsOrder?: boolean;
    readonly makesCart?: boolean;
    readonly send: (cartId: Id, moved: MovedIds) => ShopAnswer<CartView>;
}

interface NotForThem {
    readonly kept: undefined;
    readonly problem: ShopProblem;
}

interface OrderConsent {
    readonly cancelsOrder: boolean;
    readonly key: ActionKey;
}

type OpenedAgain =
    | { readonly answer: CartAnswer }
    | {
          readonly cart: CartView;
          readonly moved: MovedIds;
          readonly visitor: CartOfVisitor;
      };

const LEAST_LONGER_SECONDS = 3600;

const ANY_SITE = 'https://shop.example.test';

const NOT_MOVED: MovedIds = {
    lineId: (id) => id,
    packageKey: (key) => key,
};

const NO_CART: CartAnswer = {
    kept: null,
    problem: { code: ProblemCode.CartEmpty, values: {} },
};

export const NOTHING_CHANGED: CartAnswer = {
    kept: undefined,
    problem: { code: ProblemCode.NotFound, values: {} },
};

function problemOf({ cart: _, ...problem }: Refusal): ShopProblem {
    return problem;
}

function isBusy(answer: object): boolean {
    return 'code' in answer && answer.code === ProblemCode.Busy;
}

function refusedAt({ keptUntil }: CartOfVisitor, refusal: Refusal): CartAnswer {
    const { cart } = refusal;
    return {
        kept: cart && { cart, keptUntil },
        problem: problemOf(refusal),
    };
}

function orderAt(address: string): OrderAccess | null {
    const { pathname, searchParams } = new URL(address, ANY_SITE);
    const number = pathname.split('/').findLast(Boolean);
    return number === undefined
        ? null
        : { key: searchParams.get(Parameter.Key), number };
}

async function orderedAt(address: string): Promise<CartAnswer> {
    await forgetCart();
    return {
        kept: null,
        problem: { code: ProblemCode.CartAlreadyOrdered, values: { address } },
    };
}

async function openAgain(
    before: CartView,
    address: string,
    visitor: CartOfVisitor,
    { cancelsOrder, key }: OrderConsent,
): Promise<OpenedAgain> {
    const order = orderAt(address);
    if (order === null) {
        return { answer: NOTHING_CHANGED };
    }
    const reopen = () =>
        reopenCart(order, {
            cancelsOrder,
            cartId: null,
            key: `${key}-reopen`,
        });
    const first = await reopen();
    const opened = isBusy(first) ? await reopen() : first;
    if (isProblem(opened)) {
        return {
            answer: isBusy(opened)
                ? { kept: undefined, problem: opened }
                : refusedAt(visitor, { ...opened, cart: before }),
        };
    }
    if (!('cartId' in opened)) {
        return { answer: await orderedAt(address) };
    }
    const { cart, cartId, lines } = opened;
    const lineId = (id: Id): Id =>
        lines.find(({ oldLineId }) => oldLineId === id)?.newLineId ?? id;
    const packageKey = (old: Id): Id => {
        const [first] =
            before.packages.find(({ key: own }) => own === old)?.lines ?? [];
        const moved = first && lineId(first.id);
        return (
            cart.packages.find((copy) =>
                copy.lines.some(({ id }) => id === moved),
            )?.key ?? old
        );
    };
    return {
        cart,
        moved: { lineId, packageKey },
        visitor: { id: cartId, keptUntil: await keepCart(cartId, cart) },
    };
}

async function keptAnswer(
    visitor: CartOfVisitor,
    cart: CartView,
): Promise<CartAnswer> {
    const keptUntil =
        endOf(cart) - visitor.keptUntil < LEAST_LONGER_SECONDS
            ? visitor.keptUntil
            : await keepCart(visitor.id, cart);
    return { kept: { cart, keptUntil }, problem: null };
}

async function keptLonger(id: Id, cart: CartView): Promise<CartView> {
    if (!endsSoon(cart)) {
        return cart;
    }
    const answer = await keepCartLonger(id, { key: crypto.randomUUID() });
    return isProblem(answer) ? cart : answer;
}

async function changeInNewCart({ key, send }: CartCall): Promise<CartAnswer> {
    const made = await makeCart({ key });
    if (isProblem(made)) {
        return { kept: undefined, problem: problemOf(made) };
    }
    const visitor = {
        id: made.cartId,
        keptUntil: await keepCart(made.cartId, made.cart),
    };
    await settleVisit(made.cartId);
    const answer = await send(made.cartId, NOT_MOVED);
    return isProblem(answer)
        ? refusedAt(visitor, answer)
        : keptAnswer(visitor, answer);
}

export async function refuseOther(): Promise<NotForThem | null> {
    const refusal = await refusalForOther(ownerOfPage());
    return refusal && { kept: undefined, problem: refusal };
}

export async function changeCart(call: CartCall): Promise<CartAnswer> {
    const {
        cancelsOrder = false,
        keepsOrder = false,
        key,
        makesCart = false,
        send,
    } = call;
    const visitor = await readCartOfVisitor();
    if (visitor === null) {
        return makesCart
            ? changeInNewCart(call)
            : ((await refuseOther()) ?? NO_CART);
    }
    await settleVisit(visitor.id);
    const answer = await send(visitor.id, NOT_MOVED);
    if (!isProblem(answer)) {
        return keptAnswer(visitor, answer);
    }
    if (answer.code === ProblemCode.NotFound && answer.cart === undefined) {
        if (makesCart) {
            return changeInNewCart(call);
        }
        await forgetCart();
        return NO_CART;
    }
    if (answer.code !== ProblemCode.CartAlreadyOrdered) {
        return refusedAt(visitor, answer);
    }
    if (keepsOrder) {
        return { kept: undefined, problem: null };
    }
    const { address } = answer.values;
    if (!answer.cart?.openOrder) {
        return orderedAt(address);
    }
    const opened = await openAgain(answer.cart, address, visitor, {
        cancelsOrder,
        key,
    });
    if ('answer' in opened) {
        return opened.answer;
    }
    const changed = await send(opened.visitor.id, opened.moved);
    return isProblem(changed)
        ? refusedAt(opened.visitor, { cart: opened.cart, ...changed })
        : keptAnswer(opened.visitor, changed);
}

export async function readCartAgain(): Promise<CartAnswer> {
    const visitor = await readCartOfVisitor();
    if (visitor === null) {
        const refused = await refuseOther();
        if (refused !== null) {
            return refused;
        }
    } else {
        await settleVisit(visitor.id);
    }
    const loaded = await loadCart();
    if (loaded.kept === null) {
        await forgetCart();
    }
    return visitor && loaded.kept
        ? keptAnswer(visitor, await keptLonger(visitor.id, loaded.kept.cart))
        : loaded;
}

export async function openOrderAgain(
    consent: OrderConsent,
): Promise<CartAnswer> {
    const [visitor, loaded] = await Promise.all([
        readCartOfVisitor(),
        readCartAgain(),
    ]);
    const cart = loaded.kept?.cart;
    if (visitor === null || !cart?.openOrder) {
        return loaded;
    }
    const opened = await openAgain(
        cart,
        cart.openOrder.address,
        visitor,
        consent,
    );
    return 'answer' in opened
        ? opened.answer
        : keptAnswer(opened.visitor, opened.cart);
}
