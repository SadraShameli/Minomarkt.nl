'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';

import { readSession } from '~/server/session';
import { readOwnAllergens, readSavedDishes } from '~/server/shop';

export interface VisitorLists {
    readonly allergens: readonly Term[] | null;
    readonly savedDishIds: readonly Id[] | null;
}

export async function readVisitorLists(): Promise<VisitorLists | null> {
    if ((await readSession()) === null) {
        return null;
    }
    const [saved, own] = await Promise.all([
        readSavedDishes(),
        readOwnAllergens(),
    ]);
    const hasEnded = [saved, own].some(
        (answer) =>
            isProblem(answer) && answer.code === ProblemCode.NotAllowed,
    );
    return hasEnded
        ? null
        : {
              allergens: isProblem(own) ? null : own.allergens,
              savedDishIds: isProblem(saved) ? null : saved.dishIds,
          };
}
