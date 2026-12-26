import { GENERAL_FAULT, TOO_SLOW } from '~/components/problem-text/general';

const LONGEST_WAIT_MS = 30_000;

export async function answerInTime<Answer>(
    ask: () => Promise<Answer>,
): Promise<Answer | string> {
    let clock: number | undefined;
    const tooSlow = new Promise<string>((resolve) => {
        clock = window.setTimeout(resolve, LONGEST_WAIT_MS, TOO_SLOW);
    });
    try {
        return await Promise.race([ask(), tooSlow]);
    } catch {
        return GENERAL_FAULT;
    } finally {
        window.clearTimeout(clock);
    }
}
