import { describe, expect, it, vi } from 'vitest';

import { DrawingName } from '~/components/drawings';
import {
    addressSentence,
    drawingOfQuote,
    homeBlocks,
    stepsOf,
} from '~/views/home/home-data';

import { blockOf, textOf } from '../page';

vi.mock('~/server/shop', () => ({
    readMenu: vi.fn(),
    readSettings: vi.fn(),
    readStatus: vi.fn(),
}));
vi.mock('~/server/content', () => ({
    readArticles: vi.fn(),
    readPageLinks: vi.fn(),
    readQuotes: vi.fn(),
}));

const CATERING = { address: '/catering/', id: '7', name: 'Catering' };

function split(id: string, address: string | null) {
    return {
        ...blockOf('split-content', {
            button: address && {
                address,
                id: null,
                kind: 'own_address',
                look: 'primary',
                newTab: false,
                text: 'Lees meer',
            },
            facts: [],
            photo: null,
            text: null,
            title: '',
        }),
        id,
    };
}

const NEEDED = [
    'shop-hero',
    'product-selection',
    'split-icon',
    'latest-articles',
];
const BLOCKS = NEEDED.map((slug) => blockOf(slug));
const shop = split('shop', null);
const catering = split('catering', '/catering/#aanvragen');

describe('the blocks of the home page', () => {
    it.each([
        ['first', [catering, shop]],
        ['last', [shop, catering]],
    ])('know the part about catering when it is %s', (_, splits) => {
        expect(homeBlocks([...BLOCKS, ...splits], CATERING)).toMatchObject({
            catering: { id: 'catering' },
            shop: { id: 'shop' },
        });
    });

    it('go on without the part about the shop, figures or reviews', () => {
        expect(homeBlocks([...BLOCKS, catering], CATERING)).toMatchObject({
            counter: null,
            quotes: null,
            shop: null,
        });
    });

    it.each(NEEDED)('are not complete without %s', (slug) => {
        const blocks = BLOCKS.filter(({ blockType }) => blockType !== slug);
        expect(homeBlocks([...blocks, catering], CATERING)).toBeNull();
    });

    it('are not complete without a link to catering', () => {
        expect(homeBlocks([...BLOCKS, shop], CATERING)).toBeNull();
        expect(homeBlocks([...BLOCKS, catering], null)).toBeNull();
    });
});

describe('the words of the home page', () => {
    it.each([
        ['Beste BURGER van de stad', DrawingName.Burger],
        ['Mals vlees', DrawingName.Butcher],
        ['Lekker gegeten', DrawingName.Wrap],
    ])('give the quote "%s" a drawing', (text, drawing) => {
        expect(drawingOfQuote(text)).toBe(drawing);
    });

    it('make a sentence of the address', () => {
        const address = {
            city: 'Voorbeeldstad',
            latitude: null,
            locality: 'De Hal',
            longitude: null,
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        };
        expect(addressSentence(address)).toBe(
            'Je vindt ons in De Hal, Voorbeeldstraat 1 in Voorbeeldstad.',
        );
        expect(addressSentence({ ...address, street: '' })).toBe('');
    });

    it('take the number from a step and give three steps a drawing', () => {
        const parts = ['1. Kies', '2. Betaal', 'Haal op', '4. Te veel'].map(
            (title) => ({ text: textOf('Tekst.'), title }),
        );
        const block = blockOf('split-icon', { parts, title: 'Zo werkt het' });
        expect(stepsOf(block)).toEqual({
            items: [
                { drawing: 'pizza', text: 'Tekst.', title: 'Kies' },
                { drawing: 'clock', text: 'Tekst.', title: 'Betaal' },
                { drawing: 'bag', text: 'Tekst.', title: 'Haal op' },
            ],
            title: 'Zo werkt het',
        });
    });
});
