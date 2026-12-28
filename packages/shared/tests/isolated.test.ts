import { directionOfText, isolated } from '@minomarkt/shared/isolated';
import { Direction, Locale } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

it('keeps a text in its own order between words from right to left', () => {
    expect(isolated('1825 TL Alkmaar', Locale.Arabic)).toBe(
        '\u20661825 TL Alkmaar\u2069',
    );
    expect(isolated('1825 TL Alkmaar', Locale.German)).toBe('1825 TL Alkmaar');
    expect(isolated('', Locale.Persian)).toBe('');
});

it.each(['+31200000000', '#1042', '−€11,50', '17:00–17:15', '9%'])(
    'keeps %s from left to right between Persian words',
    (text) => {
        expect(isolated(text, Locale.Persian)).toBe(`\u2066${text}\u2069`);
        expect(isolated(text, Locale.Dutch)).toBe(text);
    },
);

it('reads a name with both scripts from the right', () => {
    const cola = 'Coca-Cola 330 میلی‌لیتر';
    expect(isolated(cola, Locale.Persian)).toBe(`\u2067${cola}\u2069`);
    expect(directionOfText(cola)).toBe(Direction.RightToLeft);
    expect(directionOfText('Coca-Cola 330 ml')).toBe(Direction.LeftToRight);
});

it('keeps a name in Arabic letters apart between Dutch words', () => {
    expect(isolated('نور', Locale.Dutch)).toBe('\u2068نور\u2069');
    expect(isolated('Noor', Locale.Dutch)).toBe('Noor');
});

it('closes every line, because a new line ends the sign', () => {
    expect(isolated('بدون بصل.\n\nBel even', Locale.Dutch)).toBe(
        '\u2068بدون بصل.\u2069\n\nBel even',
    );
});
