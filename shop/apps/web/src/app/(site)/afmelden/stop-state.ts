import { ProblemCode } from '@minomarkt/shared/problems';
import {
    isProblem,
    type Received,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';

export const StopState = {
    Asking: 'asking',
    Done: 'done',
    Failed: 'failed',
} as const;

export type StopState = (typeof StopState)[keyof typeof StopState];

export interface StopAnswer {
    readonly problem: Refusal | null;
    readonly refusals: number;
    readonly state: StopState;
}

export const NOTHING_ASKED: StopAnswer = {
    problem: null,
    refusals: 0,
    state: StopState.Asking,
};

const LINK_PROBLEMS: readonly ProblemCode[] = [
    ProblemCode.DetailsMissing,
    ProblemCode.LinkUnknown,
    ProblemCode.NotFound,
];

export function isWrongLink({ code }: Refusal): boolean {
    return LINK_PROBLEMS.includes(code);
}

export function answerAfter(
    { refusals }: StopAnswer,
    answer: Received | Refusal,
): StopAnswer {
    if (!isProblem(answer)) {
        return { problem: null, refusals: 0, state: StopState.Done };
    }
    return isWrongLink(answer)
        ? { problem: null, refusals: 0, state: StopState.Failed }
        : { problem: answer, refusals: refusals + 1, state: StopState.Asking };
}
