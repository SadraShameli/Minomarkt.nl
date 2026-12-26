import { describe, expect, it } from 'vitest';

import { unbroken } from '~/lib/unbroken';

describe('unbroken', () => {
    it.each([
        ['Klaar in 25 minuten', 'Klaar in 25\u00A0minuten'],
        ['2 pizza’s en 3 wraps', '2\u00A0pizza’s en 3\u00A0wraps'],
        [
            'Open van 16:00 tot 21:00',
            'Open van 16:00\u00A0tot\u00A021:00',
        ],
        [
            'Tussen 9:30 en 12:00',
            'Tussen 9:30\u00A0en\u00A012:00',
        ],
    ])('holds "%s" together', (text, joined) => {
        expect(unbroken(text)).toBe(joined);
    });

    it.each(['Voor € 12,50 per persoon', 'Vers van de grill', ''])(
        'leaves "%s" as it is',
        (text) => {
            expect(unbroken(text)).toBe(text);
        },
    );
});
