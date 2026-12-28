import { setTimeout as wait } from 'node:timers/promises';

import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import type { Program } from '../integration/program.ts';

const LONGEST_WAIT = 45_000;
const TIME_BETWEEN_LOOKS = 100;

export interface TogetherAnswers<Result> {
    readonly done: readonly Result[];
    readonly refused: readonly ShopProblem[];
}

export async function together<Result>(
    works: readonly (() => Promise<Result>)[],
): Promise<TogetherAnswers<Result>> {
    const start = Promise.withResolvers<null>();
    const started = works.map(async (work) => {
        await start.promise;
        return work();
    });
    start.resolve(null);
    const done: Result[] = [];
    const refused: ShopProblem[] = [];
    for (const answer of await Promise.allSettled(started)) {
        if (answer.status === 'fulfilled') {
            done.push(answer.value);
            continue;
        }
        const problem = readProblem(answer.reason);
        if (problem === null) {
            throw answer.reason;
        }
        refused.push(problem);
    }
    return { done, refused };
}

export async function waitFor<Value>(
    name: string,
    read: () => Promise<Value>,
    isRight: (value: Value) => boolean,
    longestWait = LONGEST_WAIT,
): Promise<Value> {
    const end = Date.now() + longestWait;
    let value = await read();
    while (!isRight(value)) {
        if (Date.now() > end) {
            throw new Error(
                `${name} did not happen. Last seen: ${JSON.stringify(value)}`,
            );
        }
        await wait(TIME_BETWEEN_LOOKS);
        value = await read();
    }
    return value;
}

export async function whileStopped<Result>(
    program: Program,
    work: () => Promise<Result>,
): Promise<Result> {
    await program.stop();
    try {
        return await work();
    } finally {
        await program.start();
    }
}

export async function killWhen<Value>(
    program: Program,
    name: string,
    read: () => Promise<Value>,
    isReached: (value: Value) => boolean,
): Promise<void> {
    await waitFor(name, read, isReached);
    await program.kill();
    await program.start();
}
