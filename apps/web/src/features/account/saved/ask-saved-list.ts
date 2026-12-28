import type { Id } from '@minomarkt/shared/shapes/basics';

import { type Asking, askOwn } from '~/lib/query/ask-own';
import { apiRoutes } from '~/lib/routes';

import { ShownSaved } from './shown-saved';

export function askSavedList(
    owner: Id,
    question: string,
    asking: Asking,
): Promise<ShownSaved> {
    return askOwn(
        owner,
        `${apiRoutes.account.dishes}${question}`,
        ShownSaved,
        asking,
    );
}
