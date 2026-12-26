import { CategoryPlace } from '@minomarkt/shared/values/catalogue';
import { expect, it } from 'vitest';

import { menuSections } from '~/features/menu/card/menu-sections';

import { MENU } from '../catalogue/examples';

it('leads to each category that stands on the card', () => {
    const menu = {
        ...MENU,
        categories: MENU.categories.map((category) => ({
            ...category,
            hiddenPlaces:
                category.id === 'pizza' ? [CategoryPlace.Menu] : [],
        })),
    };
    const sections = menuSections(
        menu,
        { categories: null, showsAllergens: true, showsIngredients: true },
        '/menu/',
    );
    expect(sections).toHaveLength(5);
    expect(sections[0]).toEqual({
        address: '/menu/#menu-kip-pizza-s',
        name: "Kip pizza's",
    });
});
