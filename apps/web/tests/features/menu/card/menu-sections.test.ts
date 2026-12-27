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
        'nl',
    );
    expect(sections).toHaveLength(5);
    expect(sections[0]).toEqual({
        address: '/menu/#menu-kip-pizza-s',
        name: "Kip pizza's",
        photo: null,
    });
});

it('pictures a section with a dish of the meat in its address', () => {
    const [first] = MENU.dishes;
    const photo = (id: string) => ({
        address: `/api/media/file/${id}.webp`,
        alternativeText: '',
        focus: { x: 50, y: 50 },
        height: 800,
        id,
        width: 800,
    });
    const addresses = ['pizza-tonno', 'pizza-kipdoner'];
    const dishes = addresses.map((address, position) => ({
        ...first,
        address,
        categoryIds: ['kip'],
        hiddenFromList: false,
        id: `dish-${position}`,
        name: 'بيتزا',
        photo: photo(`photo-${position}`),
        position,
        preorder: null,
    }));
    const [category] = MENU.categories;
    const sections = (address: string) =>
        menuSections(
            {
                ...MENU,
                categories: [
                    {
                        ...category,
                        address,
                        hiddenPlaces: [],
                        id: 'kip',
                        name: 'بيتزا',
                    },
                ],
                dishes,
            } as typeof MENU,
            { categories: null, showsAllergens: true, showsIngredients: true },
            '/menu/',
            'nl',
        );
    expect(sections('kip-pizza-s')[0]?.photo?.id).toBe('photo-1');
    expect(sections('speciale-pizza-s')[0]?.photo?.id).toBe('photo-0');
});
