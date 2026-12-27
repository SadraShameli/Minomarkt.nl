import { isolated } from '@minomarkt/shared/isolated';
import { Locale } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

it('keeps a text in its own order between words from right to left', () => {
    expect(isolated('1825 TL Alkmaar', Locale.Arabic)).toBe(
        '\u20681825 TL Alkmaar\u2069',
    );
    expect(isolated('1825 TL Alkmaar', Locale.German)).toBe('1825 TL Alkmaar');
    expect(isolated('', Locale.Persian)).toBe('');
});
