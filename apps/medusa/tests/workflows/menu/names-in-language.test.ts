import {
    cartWith,
    rowOf,
} from '@minomarkt/medusa/tests/workflows/cart/shop-cart';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { inLanguage } from '~/workflows/menu/in-language';
import {
    choicesWithWords,
    linesInLanguage,
    withWords,
} from '~/workflows/menu/names-in-language';

import { translatedScope } from './translated-scope';

const CHOICES = ['garlic', 'mild'].map((choiceId) => ({
    choiceId,
    groupId: 'sauce',
    groupTitle: 'Saus',
    label: choiceId === 'garlic' ? 'Knoflook' : 'Mild',
    priceCents: 75,
}));

const OWN_LABEL = {
    choice_id: 'garlic',
    id: 'own',
    label: 'Knoflook',
    product_id: 'toast',
};

function scopeWith(ownRows: readonly object[] = []) {
    return translatedScope(
        Locale.Turkish,
        {
            garlic: { label: 'Sarımsaklı' },
            own: { label: 'Bol sarımsaklı' },
            sauce: { title: 'Sos' },
            toast: { title: 'Tost' },
        },
        { [CHOICES_MODULE]: { listDishChoices: async () => ownRows } },
    );
}

const { lines } = cartWith([rowOf('toast', 2, { choices: CHOICES })]);

describe('the lines of a cart in another language', () => {
    it('show what is translated, and Dutch for the rest', async () => {
        const [words] = await linesInLanguage(
            scopeWith(),
            Locale.Turkish,
            lines,
        );
        expect(words).toEqual({
            choices: [
                {
                    choiceId: 'garlic',
                    groupTitle: 'Sos',
                    label: 'Sarımsaklı',
                },
                { choiceId: 'mild', groupTitle: 'Sos', label: 'Mild' },
            ],
            name: 'Tost',
            packageName: null,
        });
    });

    it('use the own label of the dish', async () => {
        const [words] = await linesInLanguage(
            scopeWith([OWN_LABEL]),
            Locale.Turkish,
            lines,
        );
        expect(words?.choices[0]?.label).toBe('Bol sarımsaklı');
    });

    it('keeps older choices without ids distinct', () => {
        const choices = CHOICES.map((choice) => ({
            ...choice,
            choiceId: null,
        }));
        const shown = choicesWithWords(choices, {
            name: 'Tost',
            packageName: null,
            choices: [
                { choiceId: null, groupTitle: 'Sos', label: 'Sarımsaklı' },
                { choiceId: null, groupTitle: 'Sos', label: 'Hafif' },
            ],
        });
        expect(shown.map(({ label }) => label)).toEqual([
            'Sarımsaklı',
            'Hafif',
        ]);
    });

    it('change nothing but words', async () => {
        const [line] = lines;
        const [words] = await linesInLanguage(
            scopeWith(),
            Locale.Turkish,
            lines,
        );
        if (line === undefined || words === undefined) {
            throw new Error('The line is missing.');
        }
        const shown = withWords(line, words);
        expect({
            ...shown,
            choices: shown.choices.map((choice, place) => ({
                ...choice,
                groupTitle: CHOICES[place]?.groupTitle,
                label: CHOICES[place]?.label,
            })),
            name: line.name,
        }).toEqual(line);
    });

    it.each([Locale.Dutch, Locale.Arabic])(
        'stay Dutch without words in %s',
        async (language) => {
            const [words] = await linesInLanguage(scopeWith(), language, lines);
            expect(words?.name).toBe('toast');
        },
    );
});

it('never changes the rows it was given', async () => {
    const rows = [{ id: 'toast', title: 'Toast' }];
    const shown = await inLanguage(scopeWith(), Locale.Turkish, rows);
    expect(shown).toEqual([{ id: 'toast', title: 'Tost' }]);
    expect(rows).toEqual([{ id: 'toast', title: 'Toast' }]);
});
