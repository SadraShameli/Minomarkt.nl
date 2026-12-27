import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { describe, expect, it } from 'vitest';

import { balanceColumns } from '~/features/menu-designs/designs/grillmenu/balance';
import type { Section } from '~/features/menu-designs/menu/sections';

function section(id: string, dishes: number, description = ''): Section {
    const items = Array.from({ length: dishes }, (_, place) =>
        sampleItem(`${id}-${place}`, { description }),
    );

    return {
        category: {
            description: '',
            id,
            image: null,
            itemIds: items.map((item) => item.id),
            name: id,
        },
        items,
    };
}

function namesIn(sections: readonly Section[]): string[][] {
    return balanceColumns(sections).map((column) =>
        column.map(({ category }) => category.name),
    );
}

describe('two columns in balance', () => {
    it('are empty without a section', () => {
        expect(namesIn([])).toEqual([[], []]);
    });

    it('keep one section on the right, below the first frame', () => {
        expect(namesIn([section('Pizza', 6)])).toEqual([[], ['Pizza']]);
    });

    it('get one of two equal sections each', () => {
        expect(namesIn([section('Pizza', 6), section('Wraps', 6)])).toEqual([
            ['Pizza'],
            ['Wraps'],
        ]);
    });

    it('put all short sections beside a very long one', () => {
        expect(
            namesIn([
                section('Pizza', 40),
                section('Wraps', 5),
                section('Pide', 5),
            ]),
        ).toEqual([['Pizza'], ['Wraps', 'Pide']]);
    });

    it('count the lines of a text below a dish', () => {
        const long = 'x'.repeat(150);
        expect(
            namesIn([
                section('Pizza', 5, long),
                section('Wraps', 5),
                section('Pide', 5),
            ]),
        ).toEqual([['Pizza'], ['Wraps', 'Pide']]);
    });

    it('keep the order of the owner', () => {
        const sections = ['a', 'b', 'c', 'd'].map((id) => section(id, 4));
        expect(namesIn(sections).flat()).toEqual(['a', 'b', 'c', 'd']);
    });
});
