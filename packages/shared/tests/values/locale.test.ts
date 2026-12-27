import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import {
    DEFAULT_LOCALE,
    Direction,
    directionOf,
    isLocale,
    Locale,
    localeOr,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

describe('the languages of the shop', () => {
    it('start with Dutch', () => {
        expect(LOCALES[0]).toBe(DEFAULT_LOCALE);
        expect(LOCALES).toEqual([
            'nl',
            'en',
            'de',
            'tr',
            'ar',
            'fa',
            'pl',
            'uk',
        ]);
    });

    it('know their own codes only', () => {
        expect(isLocale('tr')).toBe(true);
        expect(isLocale('TR')).toBe(false);
        expect(isLocale(undefined)).toBe(false);
        expect(localeOr('fr', Locale.English)).toBe('en');
    });

    it('write only Arabic and Persian from right to left', () => {
        expect(
            LOCALES.filter(
                (locale) => directionOf(locale) === Direction.RightToLeft,
            ),
        ).toEqual([Locale.Arabic, Locale.Persian]);
    });

    it.each([undefined, null, 'ru', 7])(
        'are Dutch for the stored value %j',
        (value) => {
            expect(StoredLocale.parse(value)).toBe('nl');
        },
    );
});
