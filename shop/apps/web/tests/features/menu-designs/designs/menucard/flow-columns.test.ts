import { describe, expect, it } from 'vitest';

import { flowColumns } from '~/features/menu-designs/designs/menucard/flow-columns';
import type { CardSection } from '~/features/menu-designs/designs/menucard/sections';

import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';

const LONG_TEXT = 'tomatensaus, kaas, '.repeat(9);

function section(id: string, count: number, description = ''): CardSection {
    const items = Array.from({ length: count }, (_, place) =>
        sampleItem(`${id}${place + 1}`, { description }),
    );

    return {
        category: {
            description: '',
            id,
            image: null,
            itemIds: items.map((item) => item.id),
            name: id,
        },
        isContinued: false,
        items,
    };
}

function shown(sections: readonly CardSection[]) {
    return flowColumns(sections).map((column) =>
        column.map(({ category, isContinued, items }) => [
            category.id,
            items.length,
            isContinued,
        ]),
    );
}

describe('the two columns of the pizza page', () => {
    it('divide a section and go on with it in the second column', () => {
        const pizzas = section('pizza', 10);
        const [left, right] = flowColumns([pizzas]);
        expect(shown([pizzas])).toEqual([
            [['pizza', 4, false]],
            [['pizza', 6, true]],
        ]);
        expect(
            [...left, ...right].flatMap(({ items }) => items),
        ).toEqual(pizzas.items);
    });

    it('keep sections whole that fill the columns as they are', () => {
        expect(shown([section('one', 3), section('two', 3)])).toEqual([
            [['one', 3, false]],
            [['two', 3, false]],
        ]);
    });

    it('never leave one dish alone at the end of the first column', () => {
        expect(shown([section('pizza', 3)])).toEqual([
            [],
            [['pizza', 3, false]],
        ]);
    });

    it('never leave one dish alone in the second column', () => {
        expect(shown([section('one', 4), section('two', 2)])).toEqual([
            [['one', 4, false]],
            [['two', 2, false]],
        ]);
    });

    it('count the lines of a long text', () => {
        const sections = [section('long', 4, LONG_TEXT), section('short', 12)];
        expect(shown(sections)).toEqual([
            [['long', 4, false]],
            [['short', 12, false]],
        ]);
    });

    it('put everything in one column when there is one dish', () => {
        expect(shown([section('pizza', 1)])).toEqual([
            [],
            [['pizza', 1, false]],
        ]);
        expect(shown([])).toEqual([[], []]);
    });
});
