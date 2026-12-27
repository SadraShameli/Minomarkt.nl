'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import {
    type SavedDishes,
    SaveDishInput,
} from '@minomarkt/shared/shapes/own-dishes';

import { readCustomerOf, readOwnCustomer } from '~/features/account/server/own';
import { readSession } from '~/server/session';
import { readOwnAllergens, readSavedDishes, saveDish } from '~/server/shop';

export interface VisitorLists {
    readonly allergens: readonly Term[] | null;
    readonly customerId: Id | null;
    readonly savedDishIds: readonly Id[] | null;
}

export async function readVisitorLists(): Promise<VisitorLists | null> {
    if ((await readSession()) === null) {
        return null;
    }
    const [saved, own, known] = await Promise.all([
        readSavedDishes(),
        readOwnAllergens(),
        readOwnCustomer(),
    ]);
    const hasEnded = [saved, own, known].some(
        (answer) => isProblem(answer) && answer.code === ProblemCode.NotAllowed,
    );
    return hasEnded
        ? null
        : {
              allergens: isProblem(own) ? null : own.allergens,
              customerId: isProblem(known) ? null : known.customer.id,
              savedDishIds: isProblem(saved) ? null : saved.dishIds,
          };
}

export async function submitSavedDish(
    wish: SaveDishInput,
    owner: Id | null,
): Promise<Refusal | SavedDishes> {
    const input = SaveDishInput.safeParse(wish);
    if (!input.success) {
        return { code: ProblemCode.NotFound, values: {} };
    }
    if (owner === null) {
        return { code: ProblemCode.NotAllowed, values: {} };
    }
    const customer = await readCustomerOf(owner);
    return isProblem(customer) ? customer : saveDish(input.data);
}
