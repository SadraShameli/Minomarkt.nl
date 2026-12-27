import { GENERAL_FAULT, TOO_SLOW } from '~/components/problem-text/general';

const LONGEST_WAIT_MS = 30_000;
export const LONGEST_WAIT_FOR_ORDER_MS = 50_000;

class TooSlow extends Error {}

export async function inTime<Answer>(
    answer: Promise<Answer>,
    longestWaitMs: number,
): Promise<Answer> {
    const tooSlow = Promise.withResolvers<never>();
    const clock = setTimeout(() => {
        tooSlow.reject(new TooSlow(`No answer in ${longestWaitMs} ms.`));
    }, longestWaitMs);
    try {
        return await Promise.race([answer, tooSlow.promise]);
    } finally {
        clearTimeout(clock);
    }
}

export async function answerInTime<Answer>(
    ask: () => Promise<Answer>,
    longestWaitMs = LONGEST_WAIT_MS,
): Promise<Answer | string> {
    try {
        return await inTime(ask(), longestWaitMs);
    } catch (error) {
        return error instanceof TooSlow ? TOO_SLOW : GENERAL_FAULT;
    }
}
