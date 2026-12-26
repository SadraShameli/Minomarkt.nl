import { setTimeout as wait } from 'node:timers/promises';

const LONGEST_WAIT_MS = 3000;

export type Part<Content> =
    | { readonly content: Content; readonly isRead: true }
    | { readonly isRead: false };

export async function readPart<Content>(
    read: () => Promise<Content>,
): Promise<Part<Content>> {
    try {
        return { content: await read(), isRead: true };
    } catch {
        return { isRead: false };
    }
}

export async function inTime<Answer>(
    question: Promise<Answer>,
    otherwise: Answer,
): Promise<Answer> {
    const done = new AbortController();
    try {
        return await Promise.race([
            question.catch(() => otherwise),
            wait(LONGEST_WAIT_MS, otherwise, { signal: done.signal }),
        ]);
    } finally {
        done.abort();
    }
}
