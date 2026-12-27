import { GENERAL_FAULT, TOO_SLOW } from '~/components/problem-text/general';

const LONGEST_WAIT_MS = 30_000;
export const LONGEST_WAIT_FOR_ORDER_MS = 50_000;

export async function answerInTime<Answer>(
    ask: () => Promise<Answer>,
    longestWaitMs = LONGEST_WAIT_MS,
): Promise<Answer | string> {
    let clock: number | undefined;
    const tooSlow = new Promise<string>((resolve) => {
        clock = window.setTimeout(resolve, longestWaitMs, TOO_SLOW);
    });
    try {
        return await Promise.race([ask(), tooSlow]);
    } catch {
        return GENERAL_FAULT;
    } finally {
        window.clearTimeout(clock);
    }
}
