import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import { pointsTileText } from '~/features/account/overview/tiles';

import { POINTS } from '../points/points-settings';

const t = translatorIn(Locale.Dutch, 'account');

it.each([
    [38, 'Nog 12 punten tot €2,50 korting'],
    [49, 'Nog 1 punt tot €2,50 korting'],
    [60, '€3,00 te besteden'],
])('says what a balance of %i gives', (balance, text) => {
    expect(pointsTileText(t, balance, POINTS, Locale.Dutch)).toBe(text);
});

it('says nothing about money when a point is worth nothing', () => {
    expect(
        pointsTileText(
            t,
            60,
            { ...POINTS, pointValueHundredths: 0 },
            Locale.Dutch,
        ),
    ).toBeNull();
});
