import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

export function answerOrNull<Result extends object>(
    answer: Refusal | Result,
): Result | null {
    if (!isProblem(answer)) {
        return answer;
    }
    if (answer.code === ProblemCode.NotFound) {
        return null;
    }
    throw new Error(`The shop gave no answer: ${answer.code}`);
}
