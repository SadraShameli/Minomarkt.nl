import { CategoryPlace } from '@minomarkt/shared/values/catalogue';
import { expect, it } from 'vitest';

import { menuSections } from '~/features/menu/card/menu-sections';

import { MENU } from '../catalogue/examples';

it('leads to each category that stands on the card', () => {
    const menu = {
        ...MENU,
        categories: MENU.categories.map((category) => ({
            ...category,
            hiddenPlaces: category.id === 'pizza' ? [CategoryPlace.Menu] : [],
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
        photo: null,
    });
});

it('pictures a section with a dish of the meat in its name', () => {
    const [first] = MENU.dishes;
    const photo = (id: string) => ({
        address: `/api/media/file/${id}.webp`,
        alternativeText: '',
        focus: { x: 50, y: 50 },
        height: 800,
        id,
        width: 800,
    });
    const dishes = ['Pizza tonno', 'Pizza kipdöner'].map((name, position) => ({
        ...first,
        address: `dish-${position}`,
        categoryIds: ['kip'],
        hiddenFromList: false,
        id: `dish-${position}`,
        name,
        photo: photo(`photo-${position}`),
        position,
        preorder: null,
    }));
    const [category] = MENU.categories;
    const sections = (name: string) =>
        menuSections(
            {
                ...MENU,
                categories: [
                    { ...category, hiddenPlaces: [], id: 'kip', name },
                ],
                dishes,
            } as typeof MENU,
            { categories: null, showsAllergens: true, showsIngredients: true },
            '/menu/',
        );
    expect(sections("Kip pizza's")[0]?.photo?.id).toBe('photo-1');
    expect(sections("Speciale pizza's")[0]?.photo?.id).toBe('photo-0');
});
