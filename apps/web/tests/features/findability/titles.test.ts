import { TermKind } from '@minomarkt/shared/values/catalogue';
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
    dishTitle,
    LONGEST_TITLE,
    missingPageTitle,
    pageTitle,
    searchPageTitle,
    titleOfListPage,
} from '~/features/findability/titles';

const SUFFIX = ' | Mino Grill & Toast';
const place = { city: 'Voorbeeldstad', locality: 'winkelcentrum Voorbeeld' };
const PICKUP =
    'Bestel online bij Mino Grill & Toast in winkelcentrum Voorbeeld, Voorbeeldstad en haal je eten op.';

const dish = {
    description: '',
    name: 'Pizza Test',
    searchDescription: '',
    text: '',
};

function manyWords(count: number): string {
    return Array.from({ length: count }, (_, index) => `w${index}`).join(' ');
}

describe('titles', () => {
    it('uses the own title of a page exactly', () => {
        const searchTitle = 'Een eigen titel & meer';
        expect(pageTitle({ name: 'Kapsalon', searchTitle })).toBe(searchTitle);
        expect(dishTitle({ name: 'Pizza', searchTitle }, 'Stad')).toBe(
            searchTitle,
        );
    });

    it.each([
        [
            'a dish',
            dishTitle({ name: 'Pizza', searchTitle: '' }, 'Stad'),
            'Pizza bestellen in Stad',
        ],
        [
            'a page',
            pageTitle({ name: 'Kip & rijst', searchTitle: '' }),
            'Kip & rijst',
        ],
        ['a search', searchPageTitle('pizza'), 'Zoekresultaten voor “pizza”'],
        ['no page', missingPageTitle(), 'Pagina niet gevonden'],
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
        expect(titleOfListPage('Kapsalon', 1)).toBe('Kapsalon');
        expect(titleOfListPage('Kapsalon', 2)).toBe('Kapsalon | Pagina 2');
    });
});

describe('the description of a dish', () => {
    it('is the own one, exactly', () => {
        const searchDescription = 'Eigen tekst & meer';
        expect(dishDescription({ ...dish, searchDescription }, place)).toBe(
            searchDescription,
        );
    });

    it('says how to order when there is no text', () => {
        expect(dishDescription(dish, place)).toBe(`Pizza Test. ${PICKUP}`);
    });

    it('takes the short text before the long one', () => {
        expect(
            dishDescription(
                { ...dish, description: 'Lang.', text: 'Met kaas' },
                place,
            ),
        ).toBe(`Pizza Test. Met kaas. ${PICKUP}`);
        expect(dishDescription({ ...dish, description: 'Lang.' }, place)).toBe(
            `Pizza Test. Lang. ${PICKUP}`,
        );
    });

    it('is cut between words beyond 160 signs', () => {
        const room = LONGEST_DESCRIPTION - `Pizza Test.  ${PICKUP}`.length;
        const exact = `${'a'.repeat(room - 3)} b.`;
        const whole = dishDescription({ ...dish, text: exact }, place);
        expect(whole).toBe(`Pizza Test. ${exact} ${PICKUP}`);
        expect(whole).toHaveLength(LONGEST_DESCRIPTION);
        expect(
            dishDescription(
                { ...dish, text: `kaas, ${'a'.repeat(room)}` },
                place,
            ),
        ).toBe(`Pizza Test. kaas… ${PICKUP}`);
    });

    it('leaves the text out when the name takes all room', () => {
        const name = 'Lang '.repeat(20).trim();
        expect(dishDescription({ ...dish, name, text: 'Kaas' }, place)).toBe(
            `${name}. ${PICKUP}`,
        );
    });
});

describe('other descriptions', () => {
    const category = { name: 'Turkse pizza', searchDescription: '', text: '' };

    it('takes the first 30 words of a category', () => {
        expect(
            categoryDescription({ ...category, text: manyWords(30) }, place),
        ).toBe(manyWords(30));
        expect(
            categoryDescription({ ...category, text: manyWords(31) }, place),
        ).toBe(`${manyWords(30)}…`);
    });

    it('has a sentence for a category without a text', () => {
        expect(categoryDescription(category, place)).toBe(
            'Bekijk ons assortiment Turkse pizza. Bestel online en haal je bestelling op bij Mino Grill & Toast in Voorbeeldstad.',
        );
        expect(
            categoryDescription({ ...category, name: 'Salades' }, place),
        ).toContain('assortiment salades.');
        expect(tagDescription('Pittig')).toBe('Deze gerechten zijn pittig.');
    });

    it.each([
        [TermKind.Allergen, 'Bij deze gerechten is melk als allergeen'],
        [TermKind.Ingredient, 'Bekijk gerechten waarbij melk als ingrediënt'],
        [TermKind.Diet, 'Bekijk gerechten die zijn ingedeeld bij melk.'],
    ])('has a sentence for a term: %s', (kind, start) => {
        expect(
            termDescription({ kind, name: 'Melk', text: '' }).startsWith(start),
        ).toBe(true);
        expect(termDescription({ kind, name: 'Melk', text: 'Eigen.' })).toBe(
            'Eigen.',
        );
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
        expect(packageDescription(box, dishes)).toBe('Familiebox: 2× Kapsalon');
        expect(packageDescription(box, [])).toBe('Familiebox');
        expect(
            packageDescription({ ...box, description: 'Voor vier.' }, dishes),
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
