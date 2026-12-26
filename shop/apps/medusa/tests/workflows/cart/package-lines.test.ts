import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    answersOfCopy,
    equalCopies,
    linesOfCopy,
    type PackageForSale,
} from '../../../src/workflows/cart/package-lines.ts';
import type { CartRow } from '../../../src/workflows/cart/read-cart.ts';
import { rowOf } from './shop-cart.ts';

const PACK: PackageForSale = {
    id: 'pack',
    items: [
        { dishId: 'grill', id: 'item_grill', pieces: 1, position: 0 },
        { dishId: 'soup', id: 'item_soup', pieces: 2, position: 1 },
    ],
    name: 'Voorbeeld',
    price: { rule: PriceRule.Percent, percentHundredths: 1000 },
};
const CONTENTS = [
    { dishId: 'grill', pieces: 1 },
    { dishId: 'soup', pieces: 2 },
];

function sauce(choiceId: string) {
    return {
        choiceId,
        groupId: 'sauce',
        groupTitle: 'Sauce',
        label: choiceId,
        priceCents: 0,
    };
}

function copyOf(
    key: string,
    choiceId = 'garlic',
    pack: PackageForSale = PACK,
): CartRow[] {
    return linesOfCopy(pack, [], key).map((line, index) => ({
        ...rowOf(index === 0 ? 'grill' : 'soup', line.pieces),
        choices: index === 0 ? [sauce(choiceId)] : [],
        id: `${key}_${index}`,
        package: line.package,
    }));
}

function codeOf(work: () => unknown): string | undefined {
    try {
        work();
    } catch (error) {
        return readProblem(error)?.code;
    }
    return undefined;
}

describe('the lines of a package', () => {
    it('hold every dish with its choices, the price and all contents', () => {
        const choices = [{ choiceIds: ['garlic'], groupId: 'sauce' }];
        const shared = {
            items: CONTENTS,
            key: 'copy_1',
            name: 'Voorbeeld',
            packageId: 'pack',
            price: PACK.price,
        };
        expect(
            linesOfCopy(PACK, [{ choices, itemId: 'item_grill' }], 'copy_1'),
        ).toEqual([
            {
                choices,
                dishId: 'grill',
                package: { ...shared, itemId: 'item_grill', pieces: 1 },
                pieces: 1,
            },
            {
                choices: [],
                dishId: 'soup',
                package: { ...shared, itemId: 'item_soup', pieces: 2 },
                pieces: 2,
            },
        ]);
    });

    it('are refused for a dish that is not in it, or without dishes', () => {
        const unknown = [{ choices: [], itemId: 'item_old' }];
        expect(codeOf(() => linesOfCopy(PACK, unknown, 'copy_1'))).toBe(
            'package_incomplete',
        );
        expect(
            codeOf(() => linesOfCopy({ ...PACK, items: [] }, [], 'copy_1')),
        ).toBe('package_incomplete');
    });
});

describe('the copies of a package', () => {
    const lines = [
        ...copyOf('one'),
        rowOf('fries'),
        ...copyOf('other', 'truffle'),
        ...copyOf('two'),
    ];

    it('are one row when their choices are the same', () => {
        const keysLike = (key: string) =>
            equalCopies({ lines }, key).map((copy) => copy.key);
        expect(keysLike('one')).toEqual(['one', 'two']);
        expect(keysLike('two')).toEqual(['one', 'two']);
        expect(keysLike('other')).toEqual(['other']);
    });

    it('are apart when the price of the package changed in between', () => {
        const dearer: PackageForSale = {
            ...PACK,
            price: { rule: PriceRule.Percent, percentHundredths: 500 },
        };
        const both = [...copyOf('old'), ...copyOf('new', 'garlic', dearer)];
        expect(equalCopies({ lines: both }, 'old')).toHaveLength(1);
    });

    it('repeat their choices', () => {
        const [first] = equalCopies({ lines }, 'other');
        expect(answersOfCopy(first)).toEqual([
            {
                choices: [{ choiceIds: ['truffle'], groupId: 'sauce' }],
                itemId: 'item_grill',
            },
            { choices: [], itemId: 'item_soup' },
        ]);
    });

    it('are gone when no line has the key', () => {
        expect(codeOf(() => equalCopies({ lines }, 'nothing'))).toBe(
            'package_gone',
        );
    });
});
