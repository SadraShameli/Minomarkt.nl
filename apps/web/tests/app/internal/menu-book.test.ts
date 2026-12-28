import { MenuBookAnswer } from '@minomarkt/shared/shapes/menu-book';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/internal/menu-book/route';

const { readPageById, readPageLinks } = vi.hoisted(() => ({
    readPageById: vi.fn(),
    readPageLinks: vi.fn(),
}));

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('~/server/content/page-links', () => ({ readPageLinks }));
vi.mock('~/server/content/pages', () => ({ readPageById }));

const PAGE = {
    address: '/menu/',
    needsPassword: false,
    text: null,
    title: 'Menukaart',
};

const BOOK = {
    blockType: 'menu-book',
    categories: [
        { category: 'pcat_1', dishes: ['prod_2', 'prod_1'] },
        { category: 'pcat_2', dishes: null },
    ],
    id: 'block_1',
    selectionMode: 'manual',
};

async function answerFor(page: object | null): Promise<MenuBookAnswer> {
    readPageById.mockResolvedValue(page);
    return MenuBookAnswer.parse(await (await GET()).json());
}

beforeEach(() => {
    vi.resetAllMocks();
    readPageLinks.mockResolvedValue({ menu: { id: '7' } });
});

describe('the menu page for Medusa', () => {
    it('gives title, address, categories and chosen dishes', async () => {
        const blocks = [{ blockType: 'hero', id: 'block_0' }, BOOK];
        expect(await answerFor({ ...PAGE, blocks })).toEqual({
            address: '/menu/',
            categories: [
                { categoryId: 'pcat_1', dishIds: ['prod_2', 'prod_1'] },
                { categoryId: 'pcat_2', dishIds: [] },
            ],
            state: 'ready',
            title: 'Menukaart',
        });
        expect(readPageById).toHaveBeenCalledWith('7');
    });

    it('names no category when the owner chose none', async () => {
        const blocks = [{ ...BOOK, selectionMode: 'automatic' }];
        expect(await answerFor({ ...PAGE, blocks })).toMatchObject({
            categories: [],
            state: 'ready',
        });
    });

    it('finds the block inside the text', async () => {
        const text = {
            root: {
                children: [{ fields: BOOK, type: 'block' }],
                type: 'root',
            },
        };
        expect(await answerFor({ ...PAGE, blocks: [], text })).toMatchObject({
            state: 'ready',
        });
    });

    it.each([
        ['is not published', null, 'no_page'],
        [
            'asks a password',
            { ...PAGE, blocks: [BOOK], needsPassword: true },
            'no_page',
        ],
        ['has no block', { ...PAGE, blocks: [] }, 'no_block'],
        [
            'has two blocks',
            { ...PAGE, blocks: [BOOK, { ...BOOK, id: 'block_2' }] },
            'several_blocks',
        ],
    ])('says that the page %s', async (_name, page, state) => {
        expect(await answerFor(page)).toEqual({ state });
    });

    it('says that no page is chosen', async () => {
        readPageLinks.mockResolvedValue({ menu: null });
        expect(await answerFor({ ...PAGE, blocks: [BOOK] })).toEqual({
            state: 'no_page',
        });
        expect(readPageById).not.toHaveBeenCalled();
    });
});
