'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import {
    type SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';

import { forOwner } from '~/server/owner-of-page';
import { saveDish } from '~/server/shop';

export async function submitSavedDish(
    wish: SaveDishInput,
    owner: Id,
): Promise<Refusal | SavedDishes> {
    const input = SaveDishInput.safeParse(wish);
    if (!input.success) {
        return { code: ProblemCode.NotFound, values: {} };
    }
    return forOwner(owner, () => saveDish(input.data));
}
