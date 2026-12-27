import { beforeEach, expect, it, vi } from 'vitest';

import { readDutchAddress } from '~/features/dish/page/page-facts';

const { readMenu } = vi.hoisted(() => ({ readMenu: vi.fn() }));

vi.mock('next/navigation', () => ({
    notFound: () => {
        throw new Error('not found');
    },
}));
vi.mock('~/environment', () => ({ environment: {} }));
vi.mock('~/features/findability', () => ({}));
vi.mock('~/features/findability/read-in-language', () => ({}));
vi.mock('~/server/content/page-links', () => ({}));
vi.mock('~/server/content/site', () => ({}));
vi.mock('~/server/shop', () => ({ readMenu }));
vi.mock('~/views/parts/read-shop-facts', () => ({}));

beforeEach(() => {
    readMenu.mockResolvedValue({
        dishes: [
            { address: 'friet', localAddress: 'frytki' },
            { address: 'cola' },
        ],
    });
});

it.each([
    ['frytki', 'friet'],
    ['cola', 'cola'],
    ['concept', 'concept'],
])('finds the dish at its shown word %s', async (word, address) => {
    await expect(readDutchAddress('dishes', word)).resolves.toBe(address);
});

it('knows no dish at the Dutch word when the language has its own', async () => {
    await expect(readDutchAddress('dishes', 'friet')).rejects.toThrow(
        'not found',
    );
});
