import type { Id } from '@minomarkt/shared/shapes/basics';

import { type Asking, askOwn } from '~/lib/query/ask-own';
import { apiRoutes } from '~/lib/routes';

import { ShownPoints } from './shown-points';

export function askPoints(
    owner: Id,
    question: string,
    asking: Asking,
): Promise<ShownPoints> {
    return askOwn(
        owner,
        `${apiRoutes.account.points}${question}`,
        ShownPoints,
        asking,
    );
}
