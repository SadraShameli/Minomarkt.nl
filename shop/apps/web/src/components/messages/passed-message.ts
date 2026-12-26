import * as z from 'zod';

export const PASSED_COOKIE = 'mino_message';

export const PassedMessage = z.object({
    kind: z.enum(['error', 'info', 'success']),
    link: z.object({ address: z.string(), text: z.string() }).optional(),
    text: z.string(),
});
export type PassedMessage = z.infer<typeof PassedMessage>;

const PassedMessages = z.array(PassedMessage);

const MOST_SIGNS = 3500;

function hasRoom(messages: readonly PassedMessage[]): boolean {
    return (
        encodeURIComponent(JSON.stringify(messages)).length <= MOST_SIGNS
    );
}

export function writePassed(messages: readonly PassedMessage[]): string {
    const conclusion = messages.slice(-1);
    const kept: PassedMessage[] = [];
    for (const message of messages.slice(0, -1)) {
        if (hasRoom([...kept, message, ...conclusion])) {
            kept.push(message);
        }
    }
    return JSON.stringify([...kept, ...conclusion]);
}

export function readPassed(value: string | undefined): PassedMessage[] {
    try {
        return PassedMessages.safeParse(JSON.parse(value ?? '[]')).data ?? [];
    } catch {
        return [];
    }
}
