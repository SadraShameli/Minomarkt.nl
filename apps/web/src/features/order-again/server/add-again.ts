import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { OrderedAgain } from '@minomarkt/shared/shapes/checkout';
import type { OrderAgain } from '@minomarkt/shared/shapes/order';
import { getTranslations } from 'next-intl/server';

import type { PassedMessage } from '~/components/messages/passed-message';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import { localPathsOf } from '~/features/addresses/menu-places';
import type { CartAnswer } from '~/features/cart/cart-answer';
import { refusalText } from '~/features/cart/cart-texts';
import type { CartWish } from '~/features/cart/cart-wishes';
import { changeCart } from '~/features/cart/server/cart-calls';
import {
    keepCart,
    readCartOfVisitor,
} from '~/features/cart/server/cart-cookie';
import type { WishKind } from '~/features/cart/wish-kind';
import {
    type AddedPieces,
    cartLineItem,
    cartPackageItem,
} from '~/features/measuring';
import {
    againMessages,
    refusedMessages,
} from '~/features/order-again/result-messages';
import { orderAgain, readMenu } from '~/server/shop';

export type AgainWish = Extract<CartWish, { kind: typeof WishKind.OrderAgain }>;

interface Done extends OrderedAgain {
    readonly keptUntil: number;
}

const NOT_THIS_ORDER: Refusal = {
    code: ProblemCode.NotPossibleNow,
    values: { at: null, person: null, state: null },
};

const SAID_AS_USUAL: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.Busy,
    ProblemCode.ChangedMeanwhile,
]);

async function keep(answer: OrderedAgain): Promise<Done> {
    const keptUntil = await keepCart(answer.cartId, answer.cart);
    return { ...answer, keptUntil };
}

async function addToNewCart({
    fromLink,
    key,
    order,
}: AgainWish): Promise<Done | Refusal> {
    const answer = await orderAgain(order, { cartId: null, fromLink, key });
    return isProblem(answer) ? answer : keep(answer);
}

async function addToCart(wish: AgainWish): Promise<Done | Refusal> {
    const visitor = await readCartOfVisitor();
    if (visitor === null) {
        return addToNewCart(wish);
    }
    const { fromLink, key, order } = wish;
    const answers: Done[] = [];
    const { problem } = await changeCart({
        key,
        send: async (cartId) => {
            const answer = await orderAgain(order, { cartId, fromLink, key });
            if (isProblem(answer)) {
                return answer.code === ProblemCode.NotFound
                    ? NOT_THIS_ORDER
                    : answer;
            }
            answers.push(await keep(answer));
            return answer.cart;
        },
    });
    const done = answers.at(-1);
    if (done !== undefined) {
        return done;
    }
    return problem?.code === ProblemCode.CartAlreadyOrdered
        ? addToNewCart(wish)
        : (problem ?? NOT_THIS_ORDER);
}

function addedPieces(
    { lines, packages }: CartView,
    { added }: OrderAgain,
): AddedPieces[] {
    const places = [
        ...lines.map((line) => ({
            googleId: cartLineItem(line).googleId,
            id: line.id,
        })),
        ...packages.map((ordered) => ({
            googleId: cartPackageItem(ordered).googleId,
            id: ordered.key,
        })),
    ];
    return added.flatMap(({ googleId, quantity }) => {
        const place = places.find((one) => one.googleId === googleId);
        return place ? [{ id: place.id, pieces: quantity }] : [];
    });
}

async function messagesAfter(
    answer: Done | Refusal,
): Promise<readonly PassedMessage[]> {
    const [t, words] = await Promise.all([
        getTranslations('cart.again'),
        readShopWords(),
    ]);
    if (isProblem(answer)) {
        return SAID_AS_USUAL.has(answer.code)
            ? [{ kind: 'error', text: refusalText(answer, words) }]
            : refusedMessages(answer, t, words);
    }
    const menu = await readMenu();
    return againMessages(
        answer.again,
        t,
        words,
        isProblem(menu) ? new Map() : localPathsOf(menu, words.locale),
    );
}

export async function addAgain(wish: AgainWish): Promise<CartAnswer> {
    const answer = await addToCart(wish);
    const messages = await messagesAfter(answer);
    if (isProblem(answer)) {
        const { cart: _, ...problem } = answer;
        return {
            kept: undefined,
            problem,
            told: { added: [], messages },
        };
    }
    const { again, cart, keptUntil } = answer;
    return {
        kept: { cart, keptUntil },
        problem: null,
        told: { added: addedPieces(cart, again), messages },
    };
}
