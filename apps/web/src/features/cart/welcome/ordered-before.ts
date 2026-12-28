'use server';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import { readSession } from '~/server/session';
import { readOrderedBefore } from '~/server/shop';

export async function hasOrderedBefore(): Promise<boolean> {
    if ((await readSession()) === null) {
        return false;
    }
    const answer = await readOrderedBefore();
    return !isProblem(answer) && answer.orderedBefore;
}
