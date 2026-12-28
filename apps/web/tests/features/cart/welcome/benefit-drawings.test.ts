import { Locale } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

import { drawingOfBenefit } from '~/features/cart/welcome/benefit-drawings';

it.each([
    ['Geen servicekosten', Locale.Dutch, 'coins'],
    ['Kies zelf je afhaaltijd', Locale.Dutch, 'calendar'],
    ['Warm en vers voor je klaar', Locale.Dutch, 'cloche'],
    ['Spaar Mino Punten', Locale.Dutch, 'coin'],
    ['Altijd dichtbij', Locale.Dutch, null],
    ['SICAK ve taze', Locale.Turkish, 'cloche'],
    ['Збирайте бали Mino', Locale.Ukrainian, 'coin'],
    ['بدون رسوم خدمة', Locale.Arabic, 'coins'],
    ['Geen servicekosten', Locale.Persian, 'coins'],
])('draws %s in %s as %s', (benefit, locale, drawing) => {
    expect(drawingOfBenefit(benefit, locale)).toBe(drawing);
});
