import * as z from 'zod/mini';

export const MESSAGES_COOKIE = 'mino_messages';

export const PassedMessage = z.object({
    kind: z.enum(['error', 'info', 'success']),
    link: z.optional(z.object({ address: z.string(), text: z.string() })),
    text: z.string(),
});
export type PassedMessage = z.infer<typeof PassedMessage>;

const Sentence = z.pipe(
    z.string().check(z.minLength(1), z.maxLength(1000)),
    z.transform((text: string): PassedMessage => ({ kind: 'info', text })),
);

const PassedMessages = z
    .array(z.union([PassedMessage, Sentence]))
    .check(z.maxLength(50));

const MOST_LETTERS = 3000;

function isTooLong(messages: readonly PassedMessage[]): boolean {
    return encodeURIComponent(JSON.stringify(messages)).length > MOST_LETTERS;
}

export function writePassed(messages: readonly PassedMessage[]): string {
    const conclusion = messages.slice(-1);
    const kept: PassedMessage[] = [];
    for (const message of messages.slice(0, -1)) {
        if (!isTooLong([...kept, message, ...conclusion])) {
            kept.push(message);
        }
    }
    return JSON.stringify([...kept, ...conclusion]);
}

export function readPassed(value: string | null | undefined): PassedMessage[] {
    try {
        return PassedMessages.parse(JSON.parse(value ?? '[]'));
    } catch {
        return [];
    }
}
