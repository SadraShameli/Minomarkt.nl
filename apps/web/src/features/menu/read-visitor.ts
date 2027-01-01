import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { readSession } from '~/server/session';
import { readSignedInVisitor } from '~/server/shop';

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
    const visitor = await readSignedInVisitor();
    return isProblem(visitor) && visitor.code === ProblemCode.NotAllowed
        ? GUEST
        : visitor;
}
