import { ENDED_MESSAGES } from '@minomarkt/emails/messages/ended';
import { expect, it } from 'vitest';

it.each(ENDED_MESSAGES)('$name says what comes instead', (message) => {
    expect(message.instead.length).toBeGreaterThan(20);
});
