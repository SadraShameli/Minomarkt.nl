'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';

import { readSession } from '~/server/session';
import { saveAllergens } from '~/server/shop';

export async function submitAllergens(
    wish: SaveAllergensInput,
): Promise<OwnAllergens | Refusal> {
    const input = SaveAllergensInput.safeParse(wish);
    if (!input.success) {
        return { code: ProblemCode.DetailsMissing, values: { fields: [] } };
    }
    return (await readSession()) === null
        ? { code: ProblemCode.NotAllowed, values: {} }
        : saveAllergens(input.data);
}
