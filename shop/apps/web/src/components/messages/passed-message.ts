import * as z from 'zod';

export const MESSAGES_COOKIE = 'mino_messages';

export const PassedMessage = z.object({
    kind: z.enum(['error', 'info', 'success']),
    link: z.object({ address: z.string(), text: z.string() }).optional(),
    text: z.string(),
});
export type PassedMessage = z.infer<typeof PassedMessage>;

const Sentence = z
    .string()
    .min(1)
    .max(1000)
    .transform((text): PassedMessage => ({ kind: 'info', text }));

const PassedMessages = z.array(z.union([PassedMessage, Sentence])).max(50);

const MOST_LETTERS = 3000;

export function isTooLong(
    messages: readonly (PassedMessage | string)[],
): boolean {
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

function readList(value: string | null | undefined): unknown {
    try {
        return JSON.parse(value ?? '[]');
    } catch {
        return [];
    }
}

export function readPassed(value: string | null | undefined): PassedMessage[] {
    return PassedMessages.safeParse(readList(value)).data ?? [];
}

export function readSentences(value: string | undefined): PassedMessage[] {
    return z.array(Sentence).safeParse(readList(value)).data ?? [];
}
