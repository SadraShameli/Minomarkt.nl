import { expect, it } from 'vitest';

import { pointsTileText } from '~/features/account/overview/tiles';

import { POINTS } from '../points/points-settings';

it.each([
    [38, 'Nog 12 punten tot €\u00A02,50 korting'],
    [49, 'Nog 1 punt tot €\u00A02,50 korting'],
    [60, '€\u00A03,00 te besteden'],
])('says what a balance of %i gives', (balance, text) => {
    expect(pointsTileText(balance, POINTS)).toBe(text);
});

it('says nothing about money when a point is worth nothing', () => {
    expect(
        pointsTileText(60, { ...POINTS, pointValueHundredths: 0 }),
    ).toBeNull();
});
