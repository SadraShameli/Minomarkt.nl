import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readPortions } from '~/views/catering/read-portions';

const { readMenu } = vi.hoisted(() => ({ readMenu: vi.fn() }));

vi.mock('~/server/shop', () => ({ readMenu }));

const PHOTO = { address: '/invented.jpg', alternativeText: '', id: 'photo' };
const PART = {
    article: {
        address: '/kennisbank/hoeveel-eten/',
        id: '1',
        name: 'Hoeveel eten heb je nodig?',
    },
    portions: [
        { advice: 'Eén per persoon.', dish: 'pizza', name: "Pizza's" },
        { advice: null, dish: 'gone', name: 'Kapsalon' },
        { advice: null, dish: 'plain', name: 'Salades' },
    ],
    title: 'Hoeveel eten',
};

beforeEach(() => {
    readMenu.mockResolvedValue({
        dishes: [
            { id: 'pizza', photo: PHOTO },
            { id: 'plain', photo: null },
        ],
    });
});

describe('how much food', () => {
    it('leaves out a dish that is gone or has no photo', async () => {
        expect(await readPortions(PART)).toEqual({
            article: {
                title: 'Hoeveel eten heb je nodig?',
                url: '/kennisbank/hoeveel-eten/',
            },
            portions: [
                {
                    advice: 'Eén per persoon.',
                    dishId: 'pizza',
                    name: "Pizza's",
                    photo: PHOTO,
                },
            ],
            title: 'Hoeveel eten',
        });
    });

    it('is not there without its part or without dishes', async () => {
        expect(await readPortions(null)).toBeNull();
        expect(await readPortions({ ...PART, portions: [] })).toBeNull();
    });

    it('stays away when the menu is silent', async () => {
        readMenu.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        expect(await readPortions(PART)).toBeNull();
    });
});
