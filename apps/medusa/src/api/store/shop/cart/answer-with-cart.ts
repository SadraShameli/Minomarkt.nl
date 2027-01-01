import type { MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { CheckoutCart } from '@minomarkt/shared/shapes/checkout';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Channel } from '@minomarkt/shared/values/people';
import type { z } from 'zod';

import { readInput } from '~/api/read-input';
import {
    actorOf,
    customerIdOf,
    fieldsOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { readProblem } from '~/lib/problem';
import {
    readCartView,
    readOwnCheckoutCart,
} from '~/workflows/cart-reading/read-cart-view';
import { againWhenShort } from '~/workflows/cart/again-when-short';
import { readNotes } from '~/workflows/cart/write-notes';
import { requireOwnCart } from '~/workflows/checkout/own-cart';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';

const REFUSED = 409;

export function fromVisitor(
    request: Pick<VisitorRequest, 'auth_context'>,
): Omit<ActorInput, 'key'> {
    return { actor: actorOf(request), channel: Channel.Site };
}

export async function requireCartOfVisitor(
    request: VisitorRequest,
): Promise<string> {
    const cartId = request.params.id ?? '';
    await requireOwnCart(request.scope, {
        cartId,
        customerId: customerIdOf(request),
    });
    return cartId;
}

export function readCartOfVisitor(
    request: VisitorRequest,
): Promise<CheckoutCart> {
    return readOwnCheckoutCart(
        request.scope,
        {
            cartId: request.params.id ?? '',
            customerId: customerIdOf(request),
        },
        languageOf(request),
    );
}

async function readPresentCart(
    scope: MedusaContainer,
    cartId: string,
    language: Locale,
): Promise<CartView | null> {
    try {
        return await readCartView(scope, cartId, language);
    } catch (error) {
        if (readProblem(error) === null) {
            throw error;
        }
        return null;
    }
}

export async function answerWithCart<Answer>(
    request: Pick<VisitorRequest, 'locale' | 'scope'>,
    response: MedusaResponse<Answer | Refusal>,
    cartId: string,
    work: () => Promise<Answer>,
): Promise<void> {
    const { scope } = request;
    const language = languageOf(request);
    response.set('cache-control', 'no-store');
    try {
        response.json(await work());
    } catch (error) {
        const problem = readProblem(error);
        const cart =
            problem === null
                ? null
                : await readPresentCart(scope, cartId, language);
        if (problem === null || cart === null) {
            throw error;
        }
        response.status(REFUSED).json({
            ...(await problemInLanguage(scope, language, problem)),
            cart,
        });
    }
}

export async function changeCart<Input>(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
    schema: z.ZodType<Input>,
    ids: Readonly<Record<string, string | undefined>>,
    start: (input: Input) => Promise<unknown>,
    { mayLoseCoupons = true }: { readonly mayLoseCoupons?: boolean } = {},
): Promise<void> {
    const { body, scope } = request;
    const [cartId, { discountOrder }] = await Promise.all([
        requireCartOfVisitor(request),
        readNotes(scope, request.params.id ?? ''),
    ]);
    await answerWithCart(request, response, cartId, async () => {
        const input = readInput(schema, {
            ...fieldsOf(body),
            ...ids,
            ...fromVisitor(request),
            cartId,
        });
        await againWhenShort(() => start(input));
        return readCartView(
            scope,
            cartId,
            languageOf(request),
            mayLoseCoupons ? discountOrder : [],
        );
    });
}
