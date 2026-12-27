import { expect, it } from 'vitest';

import { drawingOfBenefit } from '~/features/cart/welcome/benefit-drawings';

it.each([
    ['Geen servicekosten', 'coins'],
    ['Kies zelf je afhaaltijd', 'calendar'],
    ['Warm en vers voor je klaar', 'cloche'],
    ['Spaar Mino Punten', 'coin'],
    ['Altijd dichtbij', null],
])('draws %s as %s', (benefit, drawing) => {
    expect(drawingOfBenefit(benefit)).toBe(drawing);
});
