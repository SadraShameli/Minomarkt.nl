import type { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { PlaceKind } from '~/features/menu/catalogue/selection';
import { findPlace, placeTexts } from '~/features/menu/catalogue/term-texts';

import { MENU } from './examples';

const TOWN = { city: 'Proefstad', locality: '' };

function wordsIn(locale: Locale) {
    return { locale, t: translatorIn(locale, 'findability') };
}

function textsFor(kind: PlaceKind, address: string, menu = MENU) {
    const found = findPlace({ address, kind }, menu);
    return (
        found &&
        placeTexts(
            found,
            TOWN,
            translatorIn('nl', 'menu.headings'),
            wordsIn('nl'),
        )
    );
}

describe('the texts of a place', () => {
    it.each([
        [
            PlaceKind.Allergen,
            'gluten',
            'gluten',
            'Gerechten met geregistreerd allergeen: gluten',
            /als allergeen geregistreerd/,
        ],
        [
            PlaceKind.Ingredient,
            'kip',
            'kip',
            'Gerechten met kip',
            /als ingrediënt is vermeld/,
        ],
        [
            PlaceKind.Diet,
            'vegetarisch',
            'vegetarisch',
            'vegetarisch',
            /ingedeeld bij vegetarisch/,
        ],
        [
            PlaceKind.Tag,
            'pittig',
            'Pittig',
            'Pittig',
            /^Deze gerechten zijn pittig\.$/,
        ],
        [
            PlaceKind.Category,
            'drinken',
            'Drinken',
            'Drinken bestellen',
            /ons assortiment drinken.*Proefstad/,
        ],
    ])(
        'has the standard ones for %s %s',
        (kind, address, title, heading, text) => {
            const texts = textsFor(kind, address);
            expect(texts).toMatchObject({ heading, title });
            expect(texts?.text).toMatch(text);
        },
    );

    it('writes the name of a term as it is in another language', () => {
        const place = { address: 'gluten', kind: PlaceKind.Allergen };
        const found = findPlace(place, MENU);
        const texts =
            found &&
            placeTexts(
                found,
                TOWN,
                translatorIn('de', 'menu.headings'),
                wordsIn('de'),
            );
        expect(texts?.heading).toBe(
            'Gerichte mit eingetragenem Allergen: gluten',
        );
        expect(texts?.text).toMatch(/^Bei diesen Gerichten.*: gluten\./);
    });

    it('uses what the owner wrote', () => {
        const menu = {
            ...MENU,
            categories: MENU.categories.map((category) => ({
                ...category,
                text: 'Koud uit de koeling.',
            })),
            terms: MENU.terms.map((term) => ({
                ...term,
                text: 'Eigen uitleg.',
            })),
        };
        expect(textsFor(PlaceKind.Category, 'drinken', menu)?.text).toBe(
            'Koud uit de koeling.',
        );
        expect(textsFor(PlaceKind.Allergen, 'gluten', menu)?.text).toBe(
            'Eigen uitleg.',
        );
    });

    it('has none for a term that is gone', () => {
        expect(textsFor(PlaceKind.Allergen, 'weg')).toBeNull();
        expect(textsFor(PlaceKind.Category, 'weg')).toBeNull();
        expect(textsFor(PlaceKind.Tag, 'weg')).toBeNull();
    });
});
