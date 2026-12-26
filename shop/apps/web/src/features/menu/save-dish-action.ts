'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';

import { readSession } from '~/server/session';
import { saveDish } from '~/server/shop';

export async function submitSavedDish(
    wish: SaveDishInput,
): Promise<Refusal | SavedDishes> {
    const input = SaveDishInput.safeParse(wish);
    if (!input.success) {
        return { code: ProblemCode.NotFound, values: {} };
    }
    return (await readSession()) === null
        ? { code: ProblemCode.NotAllowed, values: {} }
        : saveDish(input.data);
}
