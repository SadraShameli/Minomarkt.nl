import { describe, expect, it } from 'vitest';

import { chosenLocale, localeOfBrowser } from '~/lib/i18n/choose-locale';

describe('the language of a browser', () => {
    it.each([
        ['nl-NL,nl;q=0.9,en;q=0.8', 'nl'],
        ['ar-SY,ar;q=0.9', 'ar'],
        ['ar-MA', 'ar'],
        ['uk-UA,uk;q=0.9,ru;q=0.8,en;q=0.7', 'uk'],
        ['ru-RU,ru;q=0.9,de;q=0.8', 'de'],
        ['en;q=0.4, pl;q=0.9', 'pl'],
        ['en;q=0, tr', 'tr'],
        ['fr', 'nl'],
        ['*', 'nl'],
        ['', 'nl'],
        [null, 'nl'],
    ])('%s is %s', (accepted, locale) => {
        expect(localeOfBrowser(accepted)).toBe(locale);
    });

    it('gives way to what the visitor chose', () => {
        expect(chosenLocale({ accepted: 'en', kept: 'nl' })).toBe('nl');
        expect(chosenLocale({ accepted: 'en', kept: 'ru' })).toBe('en');
        expect(chosenLocale({ accepted: 'en', kept: undefined })).toBe('en');
    });
});
