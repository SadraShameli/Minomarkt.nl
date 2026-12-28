import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { readOwnCustomer } from '~/features/account/server/own';
import { readSession } from '~/server/session';
import { readOwnAllergens, readSavedDishes } from '~/server/shop';

import type { VisitorAnswer } from './visitor-answer';

const GUEST: VisitorAnswer = {
    allergens: null,
    customerId: null,
    savedDishIds: null,
};

export async function readVisitor(): Promise<Refusal | VisitorAnswer> {
    if ((await readSession()) === null) {
        return GUEST;
    }
    const [saved, own, known] = await Promise.all([
        readSavedDishes(),
        readOwnAllergens(),
        readOwnCustomer(),
    ]);
    const hasEnded = [saved, own, known].some(
        (answer) => isProblem(answer) && answer.code === ProblemCode.NotAllowed,
    );
    if (hasEnded) {
        return GUEST;
    }
    return isProblem(known)
        ? known
        : {
              allergens: isProblem(own) ? null : own,
              customerId: known.customer.id,
              savedDishIds: isProblem(saved) ? null : saved.dishIds,
          };
}
