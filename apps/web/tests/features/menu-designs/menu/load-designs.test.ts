import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    designAddresses,
    loadDesigns,
} from '~/features/menu-designs/menu/load-designs';

const { readMenu, readMenuDesigns, readSettings } = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readMenuDesigns: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/server/content/menu-designs', () => ({ readMenuDesigns }));
vi.mock('~/server/shop', () => ({ readMenu, readSettings }));

const BUSY = { code: 'busy', values: {} };

beforeEach(() => {
    readMenu.mockResolvedValue({
        categories: [
            { id: 'pizza', name: 'Pizza’s', photo: null, text: '' },
            { id: 'empty', name: 'Leeg', photo: null, text: '' },
        ],
        dishes: [
            sampleDish('margherita', { categoryIds: ['pizza'] }),
            sampleDish('iftar', {
                categoryIds: ['pizza', 'empty'],
                preorder: {
                    day: '2027-01-09',
                    orderUntil: '2027-01-08T12:00:00Z',
                },
            }),
        ],
    });
    readMenuDesigns.mockResolvedValue([
        {
            design: 'table',
            dutchName: 'Tafelmenu A5',
            id: '1',
            name: 'Tafelmenu A5',
            settings: {
                table_grill_categories: ['pizza', 'empty', 'gone'],
                table_grill_photo: ['iftar', 'margherita'],
            },
        },
    ]);
    readSettings.mockResolvedValue({
        company: {
            address: {
                city: 'Voorbeeldstad',
                locality: 'centrum',
                postcode: '1234 AB',
                street: 'Voorbeeldstraat 1',
            },
            email: 'shop@example.test',
            logo: null,
            phone: '0200001234',
        },
        hours: { groups: [] },
        ordering: { depositMode: 'off' },
        restaurant: { deliveryUrl: '', photo: null },
    });
});

describe('the designs with their menu', () => {
    it('leave out preorders and what is not on the menu', async () => {
        await expect(loadDesigns()).resolves.toMatchObject({
            designs: [
                {
                    address: 'tafelmenu-a5',
                    key: 'table',
                    values: {
                        table_grill_accent: 'grill.',
                        table_grill_categories: ['pizza'],
                        table_grill_photo: ['margherita'],
                    },
                },
            ],
            menu: {
                business: {
                    addressLine: 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
                    locality: 'Centrum',
                    siteHost: 'shop.example.test',
                },
                categories: [{ id: 'pizza', itemIds: ['margherita'] }],
                items: [{ id: 'margherita' }],
            },
        });
    });

    it('keep their Dutch address, and have the usual name without a name', async () => {
        const [design] = (await readMenuDesigns()) as { name: string }[];
        readMenuDesigns.mockResolvedValue([
            { ...design, dutchName: 'Op tafel', name: '' },
        ]);
        await expect(loadDesigns()).resolves.toMatchObject({
            designs: [{ address: 'op-tafel', name: 'Tafelmenu A5' }],
        });
    });

    it('pass on that the menu cannot be read', async () => {
        readMenu.mockResolvedValue(BUSY);
        await expect(loadDesigns()).resolves.toEqual(BUSY);
    });

    it('have an address of their own', () => {
        expect(
            designAddresses(['Crème', 'Tri-fold A4', 'Crème', 'Crème 2']),
        ).toEqual(['creme', 'tri-fold-a4', 'creme-2', 'creme-2-2']);
    });
});
