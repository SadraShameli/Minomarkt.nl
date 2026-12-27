import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';

export const LinkState = {
    Asking: 'asking',
    Done: 'done',
    Failed: 'failed',
} as const;

export type LinkState = (typeof LinkState)[keyof typeof LinkState];

export interface LinkAnswer {
    readonly problem: Refusal | null;
    readonly refusals: number;
    readonly state: LinkState;
}

export const NOTHING_ASKED: LinkAnswer = {
    problem: null,
    refusals: 0,
    state: LinkState.Asking,
};

const LINK_PROBLEMS: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DetailsMissing,
    ProblemCode.LinkExpired,
    ProblemCode.LinkUnknown,
    ProblemCode.LinkUsed,
    ProblemCode.NotFound,
]);

export function isWrongLink({ code }: Refusal): boolean {
    return LINK_PROBLEMS.has(code);
}

export function answerAfter(
    { refusals }: LinkAnswer,
    answer: Received | Refusal,
): LinkAnswer {
    if (!isProblem(answer)) {
        return { problem: null, refusals: 0, state: LinkState.Done };
    }
    return isWrongLink(answer)
        ? { problem: null, refusals: 0, state: LinkState.Failed }
        : { problem: answer, refusals: refusals + 1, state: LinkState.Asking };
}
