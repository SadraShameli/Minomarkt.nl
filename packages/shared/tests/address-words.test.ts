import {
    ADDRESS_WORDS,
    insideWords,
    pathInWords,
} from '@minomarkt/shared/address-words';
import { hasLanguage } from '@minomarkt/shared/locale-path';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

const FOLDERS = Object.entries(ADDRESS_WORDS);
const PLACES = FOLDERS.flatMap(([folder, entries]) =>
    entries.map(
        (entry) =>
            `${folder === '' ? '' : `/${folder}`}/${entry.inside}/`.replaceAll(
                '*',
                '1042',
            ),
    ),
);

describe('the words of an address', () => {
    it.each(FOLDERS)('mean one thing below "%s"', (_folder, entries) => {
        const words = entries.flatMap((entry) => [
            ...new Set(Object.values(entry)),
        ]);
        expect(new Set(words).size).toBe(words.length);
    });

    it('are plain letters, and never a language or a machine', () => {
        for (const [folder, entries] of FOLDERS) {
            for (const word of entries.flatMap((entry) =>
                Object.values(entry),
            )) {
                expect(word).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
                expect(LOCALES).not.toContain(word);
                expect(folder !== '' || hasLanguage(`/${word}/`)).toBe(true);
            }
        }
    });

    it.each(PLACES)('go to every language and back: %s', (place) => {
        for (const locale of LOCALES) {
            const shown = pathInWords(place, locale);
            expect(insideWords(shown)).toBe(place);
            expect(insideWords(shown, [locale])).toBe(place);
        }
    });

    it('leave the word of a dish alone', () => {
        expect(pathInWords('/product/cart/', Locale.Polish)).toBe(
            '/danie/cart/',
        );
    });

    it.each([
        ['/cart/', '/winkelmandje/'],
        ['/afrekenen/order-pay/1042/', '/afrekenen/betalen/1042/'],
        [
            '/afrekenen/order-received/1042/bon/',
            '/afrekenen/bestelling-ontvangen/1042/bon/',
        ],
    ])('are Dutch outside for %s', (inside, shown) => {
        expect(pathInWords(inside, Locale.Dutch)).toBe(shown);
    });

    it.each([
        '/product/pizza/',
        '/product-category/schotels/',
        '/product-tag/pittig/',
        '/ingredient/ui/',
        '/allergen/melk/',
        '/diet/halal/',
        '/pakketten/',
        '/kennisbank/',
        '/contact/',
    ])('stay to the letter in Dutch for what Google knows: %s', (address) => {
        expect(pathInWords(address, Locale.Dutch)).toBe(address);
    });
});
