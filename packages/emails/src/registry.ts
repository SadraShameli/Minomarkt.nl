import { chatMessages } from './chat/index.ts';
import { messages } from './messages/index.ts';

export function makeRegistry<Entry extends { kind: string }>(
    entries: readonly Entry[],
) {
    const byKind = new Map<string, Entry>();

    for (const entry of entries) {
        if (byKind.has(entry.kind)) {
            throw new Error(`Two messages have the kind "${entry.kind}"`);
        }
        byKind.set(entry.kind, entry);
    }

    return {
        entries,
        find(kind: Entry['kind']): Entry {
            const entry = byKind.get(kind);
            if (!entry) {
                throw new Error(`No message has the kind "${kind}"`);
            }
            return entry;
        },
    };
}

export const MESSAGES = makeRegistry(messages);
export const CHAT_MESSAGES = makeRegistry(chatMessages);
