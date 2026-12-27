import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { cartPeriod } from '~/lib/cart-period';

it.each([
    [2, 7, '2 dagen, met een account 7 dagen'],
    [1, 14, '1 dag, met een account 14 dagen'],
    [5, 5, '5 dagen'],
    [1, 1, '1 dag'],
])('writes %i and %i as "%s"', (cartDays, cartDaysAccount, text) => {
    expect(
        cartPeriod(
            { cartDays, cartDaysAccount },
            translatorIn(Locale.Dutch, 'common'),
        ),
    ).toBe(text);
});
