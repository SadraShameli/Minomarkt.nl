import { describe, expect, it } from 'vitest';

import {
    type ExtraWords,
    splitWord,
    wordsOfName,
    wordsOfText,
} from '~/workflows/search/dish-words';
import { SYNONYMS } from '~/workflows/search/synonyms';

const NAMES = [
    ['Kipshoarma', 'shoarma | kip | chicken | shawarma | sjoarma'],
    ['Kalfsshoarma', 'shoarma | kalf | kalfsvlees | shawarma | sjoarma'],
    ['Lamsshoarma', 'shoarma | lam | lamsvlees | shawarma | sjoarma'],
    [
        'Broodje kipshoarma',
        'shoarma | kip | kipbroodje | chicken | shawarma | sjoarma | broodjes | sandwich',
    ],
    ['Broodje döner', 'broodjes | sandwich | kebab'],
    ['Dürüm döner', 'wrap | wraps | kebab'],
    ['Wrap kip', 'kipwrap | chicken | wraps | durum'],
    ['Wrap falafel', 'wraps | durum'],
    ['Kapsalon kip', 'kipkapsalon | chicken'],
    ['Kapsalon shoarma', 'shawarma | sjoarma'],
    ['Kapsalon Döner', 'kebab'],
    ['Shoarmaschotel', 'schotel | shoarma | shawarma | sjoarma'],
    ['Kipschotel', 'schotel | kip | chicken'],
    ['Kipfiletschotel', 'schotel | filet | kip | kipschotel | chicken'],
    ['Mix grill schotel', ''],
    ['Schotel spareribs', 'ribs | ribbetjes'],
    ['Spareribs', 'ribs | ribbetjes'],
    ['Kipsaté', 'sate | kip | chicken'],
    ['Kipnuggets', 'nuggets | kip | chicken'],
    ['Kipvleugels', 'vleugels | kip | chicken | wings | kippenvleugels'],
    ['Kippenbout', 'bout | kip | chicken'],
    ['Lamskoteletten', 'koteletten | lam | lamsvlees'],
    ['Lams sis', 'lam | lamsvlees | spies | spiesje | shish'],
    ['Sis kebab', 'spies | spiesje | shish'],
    ['Kipburger', 'burger | kip | chicken | hamburger'],
    ['Burger met kip', 'kipburger | chicken | hamburger'],
    ['Hamburger', 'burger'],
    ['Cheeseburger', 'burger | hamburger | kaasburger'],
    ['Runderburger', 'burger | rund | rundvlees | beef | hamburger'],
    ['Rundergehakt', 'gehakt | rund | rundvlees | beef'],
    ['Turkse pizza', 'lahmacun'],
    ['Turkse pizza met kaas', 'lahmacun | cheese'],
    ['Pizza tonijn', 'tonijnpizza | vis'],
    ['Pizza Kip', 'kippizza | chicken'],
    ['Pizza shoarma', 'shawarma | sjoarma'],
    ['Tonijnsalade', 'salade | tonijn | vis'],
    ['Kipsalade', 'salade | kip | chicken'],
    ['Griekse salade', ''],
    ['Friet', 'patat | patatje | frieten | frietjes | frites'],
    ['Patat met mayonaise', 'patatje | friet | frieten | frietjes | frites'],
    ['Knoflooksaus', 'saus'],
    ['Ice tea', 'ijsthee'],
    [
        'Energiedrank',
        'drank | dranken | drinken | drankje | frisdrank | fris | energy | energydrank',
    ],
    ['Bronwater', 'water'],
    ['Kalkoenham', 'ham | kalkoen'],
    ['Shoarmabox', 'box | shoarma | shawarma | sjoarma'],
    ['Kalkoenfilet', 'filet | kalkoen'],
    ['Gyros schotel', ''],
    ['Champignons', 'champignon | paddenstoelen | paddenstoel | mushroom'],
    ['Pittige kip', 'chicken | pittig | spicy | pikant | jalapeno'],
    ['Toetje van de dag', 'nagerechten | nagerecht | dessert'],
    ['Feestpakket', ''],
    ['Gıda kip', 'chicken'],
    ['Biefstuk', 'rundvlees | beef'],
] as const;

const TEXTS = [
    [
        'Broodje met kipfilet, kaas en knoflooksaus',
        'filet | saus | kip | chicken | broodjes | sandwich | cheese',
    ],
    [
        'Vers gegrild rundvlees met friet',
        'rund | beef | patat | patatje | frieten | frietjes | frites',
    ],
    [
        'Vegetarisch, met champignons',
        'vega | vegetarische | vegetarian | veggie | champignon | paddenstoelen | paddenstoel | mushroom',
    ],
    ['Kippenbout en hamburger', 'bout | burger | kip | chicken'],
    ['Vegan en halal', ''],
] as const;

function sorted(words: readonly string[]): string[] {
    return [...words].sort();
}

function allOf({ parts, others }: ExtraWords): string[] {
    return sorted([...parts, ...others]);
}

function listed(words: string): string[] {
    return sorted(words.split(' | ').filter(Boolean));
}

describe('the extra words of a name', () => {
    it.each(NAMES)('gives %s the words of the current shop', (name, words) => {
        expect(allOf(wordsOfName(name))).toEqual(listed(words));
    });

    it('keeps the parts of a long word apart from the other words', () => {
        expect(wordsOfName('Kipshoarma')).toEqual({
            parts: ['shoarma'],
            others: ['kip', 'chicken', 'shawarma', 'sjoarma'],
        });
    });

    it('keeps the part of a word that Algolia must not split', () => {
        expect(wordsOfName('Hamburger')).toEqual({
            parts: [],
            others: ['burger'],
        });
    });

    it.each(['vegan', 'veganistisch', 'halal'])(
        'never guesses anything for %s',
        (word) => {
            expect(allOf(wordsOfName(word))).toEqual([]);
            expect(
                SYNONYMS.some(({ term, found }) =>
                    [term, ...found].includes(word),
                ),
            ).toBe(false);
        },
    );
});

describe('the extra words of a text', () => {
    it.each(TEXTS)(
        'gives "%s" the words of the current shop',
        (text, words) => {
            expect(allOf(wordsOfText(text))).toEqual(listed(words));
        },
    );

    it('joins no meat with a dish', () => {
        expect(allOf(wordsOfText('Broodje met kip'))).not.toContain(
            'kipbroodje',
        );
    });
});

describe('everyday words', () => {
    it.each([
        ['sjoarma', 'Kipshoarma'],
        ['shawarma', 'Kipshoarma'],
        ['shoarma', 'Kipshoarma'],
        ['spicy', 'Pittige kip'],
        ['pikant', 'Pittige kip'],
        ['friet', 'Patat met mayonaise'],
        ['frietjes', 'Patat met mayonaise'],
        ['patatje', 'Friet'],
        ['lahmacun', 'Turkse pizza'],
        ['kebab', 'Broodje döner'],
        ['vis', 'Pizza tonijn'],
        ['vis', 'Pizza garnalen'],
        ['vis', 'Pasta mosselen'],
        ['vis', 'Pizza ansjovis'],
        ['kipburger', 'Burger met kip'],
    ])('lets %s find %s', (typed, name) => {
        expect(allOf(wordsOfName(name))).toContain(typed);
    });
});

describe('splitting a word', () => {
    it.each([
        ['kipfiletschotel', ['schotel', 'filet'], 'kip'],
        ['shoarmaschotel', ['schotel', 'shoarma'], 'shoarma'],
        ['hamburger', ['burger'], 'ham'],
        ['kipsis', ['sis'], 'kip'],
        ['basis', [], 'basis'],
        ['shoarma', [], 'shoarma'],
    ])('splits %s', (word, parts, stem) => {
        expect(splitWord(word)).toEqual({ parts, stem });
    });
});
