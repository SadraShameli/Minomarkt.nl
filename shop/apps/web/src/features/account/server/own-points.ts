import 'server-only';

import type {
    OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { readOwnPoints } from '~/server/shop';

import { lastPage } from '~/features/account/points/points-list';

interface ShownPoints {
    readonly own: OwnPoints;
    readonly question: PointsQuestion;
}

export async function readShownPoints(
    question: PointsQuestion,
): Promise<Refusal | ShownPoints> {
    const own = await readOwnPoints(question);
    if (isProblem(own)) {
        return own;
    }
    const page = Math.min(question.page, lastPage(own.total));
    return page === question.page
        ? { own, question }
        : readShownPoints({ ...question, page });
}
