import {
    pickupText,
    pickupTextWithoutYear,
    shortPickupText,
} from '@minomarkt/emails/lib/dutch';
import { expect, it } from 'vitest';

const PICKUP = { day: '2027-01-09', end: '18:15', start: '18:00' };

it('writes a pickup time as the mails do', () => {
    expect(pickupText(PICKUP)).toBe('zaterdag 9 januari 2027 · 18:00–18:15');
    expect(pickupTextWithoutYear(PICKUP)).toBe(
        'zaterdag 9 januari · 18:00–18:15',
    );
    expect(shortPickupText(PICKUP)).toBe('zaterdag 9 januari om 18:00');
});

it('writes a pickup time in the language of the order', () => {
    expect(pickupTextWithoutYear(PICKUP, 'de')).toBe(
        'Samstag, 9. Januar · 18:00–18:15',
    );
    expect(pickupText(PICKUP, 'pl')).toBe(
        'sobota, 9 stycznia 2027 · 18:00–18:15',
    );
});
