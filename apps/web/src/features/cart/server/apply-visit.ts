import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import { rememberWelcome } from '~/server/shop';

import { forgetVisit, readVisit } from './cart-cookie';

type Remembered = Awaited<ReturnType<typeof rememberWelcome>>;

async function rememberVisit(cartId: Id): Promise<Remembered | null> {
    const key = await readVisit();
    return key === null ? null : rememberWelcome(cartId, { key });
}

function isSettled(answer: Remembered): boolean {
    return (
        !isProblem(answer) ||
        (answer.code === ProblemCode.NotFound && answer.cart !== undefined)
    );
}

export async function readCartAfterVisit(cartId: Id): Promise<CartView | null> {
    const answer = await rememberVisit(cartId);
    return answer === null || isProblem(answer) ? null : answer;
}

export async function settleVisit(cartId: Id): Promise<void> {
    const answer = await rememberVisit(cartId);
    if (answer !== null && isSettled(answer)) {
        await forgetVisit();
    }
}
