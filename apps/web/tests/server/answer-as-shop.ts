import { ProblemCode } from '@minomarkt/shared/problems';

import { ownerOfPage } from '~/server/owner-of-page';

export const NOT_THEIRS = {
    code: ProblemCode.ChangedMeanwhile,
    values: { at: null, person: null, start: null, state: null },
};

export function answerAsShop<Answer extends object>(
    customerId: string,
    answer: Answer,
): () => Promise<Answer | typeof NOT_THEIRS> {
    return () => {
        const owner = ownerOfPage();
        return Promise.resolve(
            owner === null || owner === customerId ? answer : NOT_THEIRS,
        );
    };
}
