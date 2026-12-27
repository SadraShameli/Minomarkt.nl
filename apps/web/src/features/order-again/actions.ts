'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { OrderedAgain } from '@minomarkt/shared/shapes/checkout';
import type { OrderAgain } from '@minomarkt/shared/shapes/order';
import { getTranslations } from 'next-intl/server';
import { cookies, headers } from 'next/headers';
import * as z from 'zod';

import { PassedFor, passMessages } from '~/components/messages/pass-messages';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import { refusalForOther } from '~/features/account/server/own';
import { localPathsOf } from '~/features/addresses/menu-places';
import { refusalText } from '~/features/cart/cart-texts';
import { changeCart } from '~/features/cart/server/cart-calls';
import {
    keepCart,
    readCartOfVisitor,
} from '~/features/cart/server/cart-cookie';
import {
    type AddedPieces,
    cartLineItem,
    cartPackageItem,
    flashCookie,
} from '~/features/measuring';
import { orderAgain, readMenu } from '~/server/shop';

import { againMessages, refusedMessages } from './result-messages';

const AskedAgain = z.object({
    fromLink: z.boolean(),
    key: ActionKey,
    order: z.object({
        key: z.string().min(1).max(200).nullable(),
        number: z.string().min(1).max(50),
    }),
    owner: Id.nullable(),
});
type AskedAgain = z.infer<typeof AskedAgain>;
type AddedAgain = Omit<AskedAgain, 'owner'>;

const NOT_THIS_ORDER: Refusal = {
    code: ProblemCode.NotPossibleNow,
    values: { at: null, person: null, state: null },
};

const STAYS_HERE: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.Busy,
    ProblemCode.ChangedMeanwhile,
]);

async function addToNewCart({
    order,
    ...input
}: AddedAgain): Promise<OrderedAgain | Refusal> {
    const answer = await orderAgain(order, { ...input, cartId: null });
    if (!isProblem(answer)) {
        await keepCart(answer.cartId, answer.cart);
    }
    return answer;
}

async function addToCart(asked: AddedAgain): Promise<OrderedAgain | Refusal> {
    const visitor = await readCartOfVisitor();
    if (visitor === null) {
        return addToNewCart(asked);
    }
    const { order, ...input } = asked;
    const answers: OrderedAgain[] = [];
    const { problem } = await changeCart({
        key: input.key,
        send: async (cartId) => {
            const answer = await orderAgain(order, { ...input, cartId });
            if (isProblem(answer)) {
                return answer.code === ProblemCode.NotFound
                    ? NOT_THIS_ORDER
                    : answer;
            }
            answers.push(answer);
            await keepCart(answer.cartId, answer.cart);
            return answer.cart;
        },
    });
    const done = answers.at(-1);
    if (done !== undefined) {
        return done;
    }
    return problem?.code === ProblemCode.CartAlreadyOrdered
        ? addToNewCart(asked)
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

async function measure({ again, cart }: OrderedAgain): Promise<void> {
    const [incoming, store] = await Promise.all([headers(), cookies()]);
    const flash = flashCookie({
        cookies: incoming.get('cookie') ?? '',
        events: [],
        isStaff: false,
        orderedAgain: addedPieces(cart, again),
    });
    if (flash !== null) {
        store.set(flash.name, flash.value, flash.options);
    }
}

async function addForOwner({
    owner,
    ...asked
}: AskedAgain): Promise<OrderedAgain | Refusal> {
    return (await refusalForOther(owner)) ?? addToCart(asked);
}

export async function submitOrderAgain(
    sent: AskedAgain,
): Promise<string | true> {
    const asked = AskedAgain.safeParse(sent);
    const answer = asked.success
        ? await addForOwner(asked.data)
        : NOT_THIS_ORDER;
    const words = await readShopWords();
    if (!isProblem(answer)) {
        await measure(answer);
    } else if (STAYS_HERE.has(answer.code)) {
        return refusalText(answer, words);
    }
    const [t, menu] = await Promise.all([
        getTranslations('cart.again'),
        readMenu(),
    ]);
    await passMessages(
        isProblem(answer)
            ? refusedMessages(answer, t, words)
            : againMessages(
                  answer.again,
                  t,
                  words,
                  isProblem(menu)
                      ? new Map()
                      : localPathsOf(menu, words.locale),
              ),
        PassedFor.NextVisit,
    );
    return true;
}
