import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    categoryDescription,
    dishDescription,
    LONGEST_DESCRIPTION,
    packageDescription,
    tagDescription,
    termDescription,
    textDescription,
} from '~/features/findability/descriptions';
import {
    categoryTitle,
    dishTitle,
    lengthOf,
    LONGEST_TITLE,
    missingPageTitle,
    pageTitle,
    searchPageTitle,
    titleOfListPage,
} from '~/features/findability/titles';

function wordsIn(locale: Locale) {
    return { locale, t: translatorIn(locale, 'findability') };
}

const dutch = wordsIn(Locale.Dutch);
const SUFFIX = ' | Mino Grill & Pizza';
const TOWN = { city: 'Stad' };
const place = { city: 'Voorbeeldstad', locality: 'winkelcentrum Voorbeeld' };
const PICKUP =
    'Bestel online bij Mino Grill & Pizza in winkelcentrum Voorbeeld, Voorbeeldstad en haal je eten op.';

const dish = {
    description: '',
    name: 'Pizza Test',
    searchDescription: '',
    text: '',
};

describe('titles', () => {
    it('uses the own title of a page exactly', () => {
        const searchTitle = 'Een eigen titel & meer';
        expect(pageTitle({ name: 'Kapsalon', searchTitle })).toBe(searchTitle);
        expect(dishTitle({ name: 'Pizza', searchTitle }, TOWN, dutch)).toBe(
            searchTitle,
        );
    });

    it.each([
        [
            'a dish',
            dishTitle({ name: 'Pizza', searchTitle: '' }, TOWN, dutch),
            'Pizza bestellen in Stad',
        ],
        [
            'a category',
            categoryTitle({ name: 'Kapsalon', searchTitle: '' }, TOWN, dutch),
            'Kapsalon',
        ],
        [
            'a page',
            pageTitle({ name: 'Kip & rijst', searchTitle: '' }),
            'Kip & rijst',
        ],
        [
            'a search',
            searchPageTitle('pizza', dutch),
            'Zoekresultaten voor “pizza”',
        ],
        ['no page', missingPageTitle(dutch), 'Pagina niet gevonden'],
    ])('makes the title of %s', (_name, title, start) => {
        expect(title).toBe(`${start}${SUFFIX}`);
    });

    it('adds the name of the shop up to 60 signs', () => {
        const fits = 'é'.repeat(LONGEST_TITLE - SUFFIX.length);
        expect(pageTitle({ name: fits, searchTitle: '' })).toBe(
            `${fits}${SUFFIX}`,
        );
        expect(pageTitle({ name: `${fits}e`, searchTitle: '' })).toBe(
            `${fits}e`,
        );
    });

    it('names a later page of a list', () => {
        expect(titleOfListPage('Kapsalon', 1, dutch)).toBe('Kapsalon');
        expect(titleOfListPage('Kapsalon', 2, dutch)).toBe(
            'Kapsalon | Pagina 2',
        );
    });
});

describe('titles in every language', () => {
    const others = LOCALES.filter((locale) => locale !== Locale.Dutch);
    const alkmaar = { city: 'Alkmaar', locality: 'winkelcentrum De Mare' };

    it.each([
        ['en', 'Kapsalon takeaway in Alkmaar'],
        ['de', 'Kapsalon bestellen in Alkmaar'],
        ['tr', 'Alkmaar’da Kapsalon siparişi'],
        ['ar', 'اطلب Kapsalon في ألكمار'],
        ['fa', 'سفارش Kapsalon در آلکمار'],
        ['pl', 'Kapsalon na wynos w Alkmaar'],
        ['uk', 'Kapsalon: замовити в Алкмарі'],
    ] as const)('name the dish and the town in %s', (locale, start) => {
        const page = { name: 'Kapsalon', searchTitle: '' };
        const language = wordsIn(locale);
        expect(dishTitle(page, alkmaar, language)).toBe(`${start}${SUFFIX}`);
        expect(categoryTitle(page, alkmaar, language)).toBe(
            `${start}${SUFFIX}`,
        );
    });

    it.each(others)('fit Google and hold nothing Dutch in %s', (locale) => {
        const language = wordsIn(locale);
        const name = 'Kapsalon';
        const texts = [
            dishDescription({ ...dish, name }, alkmaar, language),
            categoryDescription(
                { name, searchDescription: '', text: '' },
                alkmaar,
                language,
            ),
            tagDescription(name, language),
        ];
        for (const text of texts) {
            expect(lengthOf(text)).toBeLessThanOrEqual(LONGEST_DESCRIPTION);
            expect(text).toContain(name);
            expect(text).not.toContain('winkelcentrum');
        }
        for (const text of [
            missingPageTitle(language),
            searchPageTitle('pizza', language),
            titleOfListPage(name, 2, language),
        ]) {
            expect(lengthOf(text)).toBeLessThanOrEqual(LONGEST_TITLE);
            expect(text).not.toMatch(/Pagina|Zoek/);
        }
    });
});

describe('the description of a dish', () => {
    it('is the own one, exactly', () => {
        const searchDescription = 'Eigen tekst & meer';
        expect(
            dishDescription({ ...dish, searchDescription }, place, dutch),
        ).toBe(searchDescription);
    });

    it('says how to order when there is no text', () => {
        expect(dishDescription(dish, place, dutch)).toBe(
            `Pizza Test. ${PICKUP}`,
        );
    });

    it('takes the short text before the long one', () => {
        expect(
            dishDescription(
                { ...dish, description: 'Lang.', text: 'Met kaas' },
                place,
                dutch,
            ),
        ).toBe(`Pizza Test. Met kaas. ${PICKUP}`);
        expect(
            dishDescription({ ...dish, description: 'Lang.' }, place, dutch),
        ).toBe(`Pizza Test. Lang. ${PICKUP}`);
    });

    it('is cut between words beyond 160 signs', () => {
        const room = LONGEST_DESCRIPTION - `Pizza Test.  ${PICKUP}`.length;
        const exact = `${'a'.repeat(room - 3)} b.`;
        const whole = dishDescription({ ...dish, text: exact }, place, dutch);
        expect(whole).toBe(`Pizza Test. ${exact} ${PICKUP}`);
        expect(whole).toHaveLength(LONGEST_DESCRIPTION);
        expect(
            dishDescription(
                { ...dish, text: `kaas, ${'a'.repeat(room)}` },
                place,
                dutch,
            ),
        ).toBe(`Pizza Test. kaas… ${PICKUP}`);
    });

    it('leaves the text out when the name takes all room', () => {
        const name = 'Lang '.repeat(20).trim();
        expect(
            dishDescription({ ...dish, name, text: 'Kaas' }, place, dutch),
        ).toBe(`${name}. ${PICKUP}`);
    });
});

describe('other descriptions', () => {
    const category = { name: 'Turkse pizza', searchDescription: '', text: '' };

    function described(text: string): string {
        return categoryDescription({ ...category, text }, place, dutch);
    }

    it('takes the whole text of a category when it fits Google', () => {
        const text = `${'a'.repeat(LONGEST_DESCRIPTION - 3)} b.`;
        expect(described(text)).toBe(text);
    });

    it('stops a longer text after the last whole sentence that fits', () => {
        const first = `${'kaas '.repeat(15)}saus.`;
        expect(described(`${first} ${'brood '.repeat(20)}`)).toBe(first);
    });

    it('stops between words when the first sentence is too long', () => {
        const text = described('kaas '.repeat(60));
        expect(text).toMatch(/kaas…$/);
        expect(lengthOf(text)).toBeLessThanOrEqual(LONGEST_DESCRIPTION);
    });

    it('has a sentence for a category without a text', () => {
        expect(categoryDescription(category, place, dutch)).toBe(
            'Bekijk ons assortiment Turkse pizza. Bestel online en haal je bestelling op bij Mino Grill & Pizza in Voorbeeldstad.',
        );
        expect(
            categoryDescription({ ...category, name: 'Salades' }, place, dutch),
        ).toContain('assortiment salades.');
        expect(tagDescription('Pittig', dutch)).toBe(
            'Deze gerechten zijn pittig.',
        );
    });

    it.each([
        [TermKind.Allergen, 'Bij deze gerechten is melk als allergeen'],
        [TermKind.Ingredient, 'Bekijk gerechten waarbij melk als ingrediënt'],
        [TermKind.Diet, 'Bekijk gerechten die zijn ingedeeld bij melk.'],
    ])('has a sentence for a term: %s', (kind, start) => {
        expect(
            termDescription({ kind, name: 'Melk', text: '' }, dutch).startsWith(
                start,
            ),
        ).toBe(true);
        expect(
            termDescription({ kind, name: 'Melk', text: 'Eigen.' }, dutch),
        ).toBe('Eigen.');
    });

    it('names the dishes of a package without a text', () => {
        const box = {
            description: '',
            items: [
                { dishId: 'a', id: '1', pieces: 2, position: 0 },
                { dishId: 'gone', id: '2', pieces: 1, position: 1 },
            ],
            name: 'Familiebox',
            searchDescription: '',
        };
        const dishes = [{ id: 'a', name: 'Kapsalon' }];
        expect(packageDescription(box, dishes, Locale.Dutch)).toBe(
            'Familiebox: 2× Kapsalon',
        );
        expect(packageDescription(box, [], Locale.Dutch)).toBe('Familiebox');
        expect(
            packageDescription(
                { ...box, description: 'Voor vier.' },
                dishes,
                Locale.Dutch,
            ),
        ).toBe('Voor vier.');
    });

    it('takes own text, summary and text in that order', () => {
        const texts = {
            searchDescription: 'Eigen',
            summary: 'Kort',
            text: 'Tekst',
        };
        expect(textDescription(texts)).toBe('Eigen');
        expect(textDescription({ ...texts, searchDescription: '' })).toBe(
            'Kort',
        );
        expect(
            textDescription({ ...texts, searchDescription: '', summary: '' }),
        ).toBe('Tekst');
    });
});
