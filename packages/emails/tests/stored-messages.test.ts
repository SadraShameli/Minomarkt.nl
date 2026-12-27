import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import { CHAT_MESSAGES, MESSAGES } from '../src/registry.ts';
import { shop } from './shop.ts';
import stored from './stored-messages.json';

describe('a message that waited from before a change', () => {
    it.each(stored.mails)('$kind is still written', ({ kind, values }) => {
        const message = MESSAGES.entries.find((entry) => entry.kind === kind);
        expect(message).toBeDefined();
        expect(message?.values.safeParse(values).error).toBeUndefined();
        expect(() => message?.write(values, shop)).not.toThrow();
    });

    it.each(stored.chats)('$kind is still written', ({ kind, values }) => {
        const message = CHAT_MESSAGES.entries.find(
            (entry) => entry.kind === kind,
        );
        expect(message).toBeDefined();
        expect(message?.write(values, shop).text).not.toBe('');
    });

    it('says nothing of money when nothing is open', () => {
        const late = stored.chats.find(
            ({ kind }) => kind === AlertKind.OrderOverdue,
        );
        expect(late?.values).toMatchObject({ toCollectCents: 0 });
        expect(
            CHAT_MESSAGES.find(AlertKind.OrderOverdue).write(late?.values, shop)
                .text,
        ).not.toContain('Nog te ontvangen');
    });
});
