import { describe, expect, it } from 'vitest';

import { dishPhotos } from '~/views/parts/dish-photos';

function dish(id: string, hasPhoto = true, alternativeText = '') {
    return {
        id,
        name: `Gerecht ${id}`,
        photo: hasPhoto
            ? { address: `/${id}.webp`, alternativeText, id }
            : null,
    };
}

const DISHES = [
    dish('a'),
    dish('b', false),
    dish('c'),
    dish('d', true, 'Een bord'),
];

describe('photos of chosen dishes', () => {
    it('keep the chosen order and their text, else the name of the dish', () => {
        expect(dishPhotos(['d', 'a', 'd'], DISHES, 3)).toEqual([
            { address: '/d.webp', alternativeText: 'Een bord', id: 'd' },
            { address: '/a.webp', alternativeText: 'Gerecht a', id: 'a' },
        ]);
    });

    it('skip a dish that is gone or has no photo, before they are counted', () => {
        expect(
            dishPhotos(['weg', 'b', 'a', 'c', 'd'], DISHES, 2).map(
                ({ id }) => id,
            ),
        ).toEqual(['a', 'c']);
    });
});
