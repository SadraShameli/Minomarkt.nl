import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { sampleMenu } from '@minomarkt/web/tests/features/menu-designs/menu/sample-menu';
import { describe, expect, it } from 'vitest';

import { placeRest } from '~/features/menu-designs/kit/overflow';

const MENU = sampleMenu({
    Burgers: [sampleItem('burger')],
    Nieuw: [sampleItem('nieuw')],
    Pizza: [sampleItem('salami'), sampleItem('tonno')],
});

describe('a design with a fixed number of sides', () => {
    it('gives a category without a place the emptiest column', () => {
        expect(
            placeRest(
                MENU,
                { left: ['Pizza'], right: ['Burgers'] },
                {
                    boxedDishes: new Set(),
                    placedCategories: new Set(['Pizza', 'Burgers']),
                },
            ),
        ).toEqual({ left: ['Pizza'], right: ['Burgers', 'Nieuw'] });
    });

    it('changes nothing when every category has a place', () => {
        const columns = { left: ['Pizza', 'Nieuw'], right: ['Burgers'] };
        expect(
            placeRest(MENU, columns, {
                boxedDishes: new Set(),
                placedCategories: new Set(Object.values(columns).flat()),
            }),
        ).toEqual(columns);
    });
});
