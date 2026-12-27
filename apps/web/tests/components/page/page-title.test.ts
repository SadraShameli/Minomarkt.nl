import { describe, expect, it } from 'vitest';

import {
    hasSoftHyphen,
    keepAmountTogether,
    measureTitle,
    wholeEmailWord,
} from '~/components/page/title-measure';

describe('measureTitle', () => {
    it.each([
        ['Contact', 7],
        ['Onze winkel', 5.75],
        ['Mmm', 5.25],
        ['Шаурма', 7.5],
        ['Іній', 3],
        ['', 1],
    ])('gives the width of the longest word of "%s"', (title, width) => {
        expect(measureTitle(title).longestWord).toBe(width);
    });

    it('counts the parts of a word with a hyphen apart', () => {
        expect(measureTitle('Turkse-pizza').longestWord).toBe(6);
    });

    it('counts e-mail as one word', () => {
        expect(measureTitle('E-mail').longestWord).toBe(5.75);
    });

    it('leaves out a soft hyphen', () => {
        expect(measureTitle('Cate\u00ADring').longestWord).toBe(7.5);
    });

    it.each([
        ['Achttien tekens hx', false],
        ['Negentien tekens hxy', true],
        ['Dertienletter', false],
        ['Veertienletter', true],
    ])('takes the smaller step for "%s": %s', (title, isLong) => {
        expect(measureTitle(title).isLong).toBe(isLong);
    });

    it.each([
        ['Barbecue voor 10 personen', true],
        ['Schotel voor 2', true],
        ['Voor 2 personen', false],
        ['Alles voor je feest', false],
        ['Meal deal for 2 people', true],
        ['Kebab für 2', true],
        ['Kapsalon menüsü 2 kişilik', true],
        ['عرض كابسالون لـ 2', true],
        ['پک برای 2 نفر', true],
        ['Zestaw dla 2 osób', true],
        ['Набір для 2 осіб', true],
    ])('sees whether "%s" ends with an amount: %s', (title, ends) => {
        expect(measureTitle(title).endsWithAmount).toBe(ends);
    });

    it('gives the longest of the two best lines', () => {
        expect(measureTitle('aaa bbb cccc').longestLine).toBe(7);
    });
});

describe('the words of a title', () => {
    it('keeps the amount at the end on one line', () => {
        expect(keepAmountTogether('Barbecue voor 10 personen')).toBe(
            'Barbecue voor\u00A010\u00A0personen',
        );
    });

    it('never breaks e-mail at its hyphen', () => {
        expect(wholeEmailWord('Je e-mailadres')).toBe('Je e\u2011mailadres');
        expect(wholeEmailWord('Turkse-pizza')).toBe('Turkse-pizza');
    });

    it('knows a title with its own places to break', () => {
        expect(hasSoftHyphen('Cate\u00ADring')).toBe(true);
        expect(hasSoftHyphen('Catering')).toBe(false);
    });
});
