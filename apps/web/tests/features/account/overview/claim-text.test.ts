import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { claimedText } from '~/features/account/overview/claim-text';

it.each([
    [
        { orders: 3, pendingPoints: 12, points: 24 },
        '3 eerdere bestellingen zijn aan je account toegevoegd. Je hebt 24 Mino Punten ontvangen. Nog 12 Mino Punten worden bijgeschreven na afhalen.',
    ],
    [
        { orders: 1, pendingPoints: 1, points: 1 },
        '1 eerdere bestelling is aan je account toegevoegd. Je hebt 1 Mino Punt ontvangen. Nog 1 Mino Punt wordt bijgeschreven na afhalen.',
    ],
    [
        { orders: 1, pendingPoints: 5, points: 0 },
        '1 eerdere bestelling is aan je account toegevoegd. 5 Mino Punten worden bijgeschreven na afhalen.',
    ],
    [
        { orders: 0, pendingPoints: 0, points: 0 },
        'Je eerdere bestellingen staan al in je account.',
    ],
])('says what %o added', (added, text) => {
    expect(claimedText(translatorIn(Locale.Dutch, 'account'), added)).toBe(
        text,
    );
});
