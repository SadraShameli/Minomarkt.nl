export class TooSlow extends Error {}

export async function inTime<Answer>(
    answer: Promise<Answer>,
    longestWaitMs: number,
): Promise<Answer> {
    let clock: ReturnType<typeof setTimeout> | undefined;
    const tooSlow = new Promise<never>((_resolve, reject) => {
        clock = setTimeout(() => {
            reject(new TooSlow(`No answer in ${longestWaitMs} ms.`));
        }, longestWaitMs);
    });
    try {
        return await Promise.race([answer, tooSlow]);
    } finally {
        clearTimeout(clock);
    }
}
