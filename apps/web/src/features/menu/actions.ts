'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import {
    type SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { ListGroup } from '@minomarkt/shared/shapes/search';
import * as z from 'zod';

import { searchSite } from '~/features/search/server';
import { readSession } from '~/server/session';
import { readOwnAllergens, readSavedDishes, saveDish } from '~/server/shop';

import { cleanWord } from './catalogue/selection';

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
        (answer) => isProblem(answer) && answer.code === ProblemCode.NotAllowed,
    );
    return hasEnded
        ? null
        : {
              allergens: isProblem(own) ? null : own.allergens,
              savedDishIds: isProblem(saved) ? null : saved.dishIds,
          };
}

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

const Word = z.string().transform(cleanWord).pipe(z.string().min(1));

export async function searchCard(asked: string): Promise<Id[] | null> {
    const word = Word.safeParse(asked);
    if (!word.success) {
        return [];
    }
    const found = await searchSite(word.data, [ListGroup.Dishes]);
    return found && [...found.dishIds];
}
