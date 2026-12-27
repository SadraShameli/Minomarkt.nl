import { confirmationWay } from '@minomarkt/shared/confirmation-way';
import { describe, expect, it } from 'vitest';

const BOTH = { confirmsByMail: true, confirmsBySms: true };

describe('how an order is confirmed', () => {
    it.each([
        ['email', BOTH, 'email'],
        ['email', { ...BOTH, confirmsByMail: false }, null],
        ['sms', BOTH, 'sms'],
        ['sms', { ...BOTH, confirmsBySms: false }, null],
        [null, BOTH, null],
    ] as const)('messages by %s, with %o: %s', (messagesBy, ways, way) => {
        expect(confirmationWay(messagesBy, ways)).toBe(way);
    });
});
