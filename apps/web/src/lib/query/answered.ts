import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { answerInTime } from '~/lib/answer-in-time';

export class Refused extends Error {
    public constructor(public readonly refusal: Refusal) {
        super(refusal.code);
        this.name = 'Refused';
    }
}

export class Unanswered extends Error {
    public constructor(public readonly text: string) {
        super('No answer came.');
        this.name = 'Unanswered';
    }
}

export async function answered<Answer extends object>(
    ask: () => Promise<Answer | Refusal>,
    longestWaitMs?: number,
): Promise<Answer> {
    const answer = await answerInTime(ask, longestWaitMs);
    if (typeof answer === 'string') {
        throw new Unanswered(answer);
    }
    if (isProblem(answer)) {
        throw new Refused(answer);
    }
    return answer;
}
