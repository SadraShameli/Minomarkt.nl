import type { MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import type { z } from 'zod';

import { readProblem } from '../../../../lib/problem.ts';
import { readNotes } from '../../../../workflows/cart/write-notes.ts';
import { readCartView } from '../../../../workflows/cart-reading/read-cart-view.ts';
import { requireOwnCart } from '../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../read-input.ts';
import {
    fieldsOf,
    visitorActor,
    type VisitorRequest,
} from '../visitor.ts';

const REFUSED = 409;

export function fromVisitor({
    auth_context,
}: Pick<VisitorRequest, 'auth_context'>): Omit<ActorInput, 'key'> {
    const customerId = auth_context?.actor_id;
    return {
        actor: visitorActor(customerId ? { customerId } : null),
        channel: Channel.Site,
    };
}

export async function requireCartOfVisitor({
    auth_context,
    params,
    scope,
}: VisitorRequest): Promise<string> {
    const cartId = params.id ?? '';
    await requireOwnCart(scope, {
        cartId,
        customerId: auth_context?.actor_id || null,
    });
    return cartId;
}

async function readPresentCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<CartView | null> {
    try {
        return await readCartView(scope, cartId);
    } catch (error) {
        if (readProblem(error) === null) {
            throw error;
        }
        return null;
    }
}

export async function answerWithCart<Answer>(
    scope: MedusaContainer,
    response: MedusaResponse<Answer | Refusal>,
    cartId: string,
    work: () => Promise<Answer>,
): Promise<void> {
    response.set('cache-control', 'no-store');
    try {
        response.json(await work());
    } catch (error) {
        const problem = readProblem(error);
        const cart =
            problem === null ? null : await readPresentCart(scope, cartId);
        if (problem === null || cart === null) {
            throw error;
        }
        response.status(REFUSED).json({ ...problem, cart });
    }
}

export async function changeCart<Input>(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
    schema: z.ZodType<Input>,
    ids: Readonly<Record<string, string | undefined>>,
    start: (input: Input) => Promise<unknown>,
): Promise<void> {
    const { body, scope } = request;
    const cartId = await requireCartOfVisitor(request);
    await answerWithCart(scope, response, cartId, async () => {
        const input = readInput(schema, {
            ...fieldsOf(body),
            ...ids,
            ...fromVisitor(request),
            cartId,
        });
        const { discountOrder } = await readNotes(scope, cartId);
        await start(input);
        return readCartView(scope, cartId, discountOrder);
    });
}
