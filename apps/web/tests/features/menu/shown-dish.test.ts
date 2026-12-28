import { TermKind } from '@minomarkt/shared/values/catalogue';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { expect, it } from 'vitest';

import { ShownDish } from '~/features/menu/shown-dish';

const GLUTEN = {
    address: 'gluten',
    id: 'gluten',
    kind: TermKind.Allergen,
    name: 'Gluten',
    position: 0,
    text: 'Een lange uitleg die niemand op een kaart ziet.',
};

it('sends the browser only what a card shows', () => {
    const shown = ShownDish.parse(
        sampleDish('pizza', {
            description: 'Een heel verhaal',
            terms: [
                GLUTEN,
                { ...GLUTEN, id: 'kaas', kind: TermKind.Ingredient },
            ],
        }),
    );
    expect(shown.name).toBe('pizza');
    expect(shown.terms).toEqual([
        { id: 'gluten', kind: TermKind.Allergen, name: 'Gluten' },
    ]);
    expect(shown).not.toHaveProperty('categoryIds');
    expect(shown).not.toHaveProperty('description');
});
