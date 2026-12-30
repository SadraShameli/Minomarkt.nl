import { Locale } from '@minomarkt/shared/values/locale';
import { samplePackage } from '@minomarkt/web/tests/sample-dish';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DrawingName } from '~/components/drawings';
import { addressSentence, readHomeData, stepsOf } from '~/views/home/home-data';

import { blockOf } from '../page';

vi.mock('~/environment', () => ({ environment: {} }));
const { readArticles, readMenu, readQuotes } = vi.hoisted(() => ({
    readArticles: vi.fn(),
    readMenu: vi.fn(),
    readQuotes: vi.fn(),
}));

vi.mock('~/server/shop', () => ({
    readMenu,
    readSettings: async () => ({
        company: { address: { city: '', locality: '', street: '' } },
        ordering: { depositMode: 'off' },
        reviews: { googleUrl: 'https://reviews.example.test/' },
    }),
    readStatus: async () => ({}),
}));
vi.mock('~/server/content/articles', () => ({ readArticles }));
vi.mock('~/server/content/quotes-and-logos', () => ({ readQuotes }));

const STEP = { text: null, title: null };
const HOME = {
    articles: { isShown: true, title: 'Lees verder' },
    catering: {
        button: null,
        facts: [],
        isShown: true,
        photo: null,
        text: 'Wij koken.',
        title: 'Voor een groep',
    },
    dishes: [],
    reviews: {
        isShown: true,
        quotes: [],
        rating: 4.8,
        ratingText: 'op Google',
    },
    shop: { facts: [], photo: null, text: 'Kom langs.' },
    steps: {
        first: { text: 'Uit het menu.', title: 'Kies' },
        isShown: true,
        second: STEP,
        third: { text: null, title: 'Haal op' },
        title: 'Zo werkt het',
    },
    title: 'Welkom',
};

function homeWithout(
    ...names: ('articles' | 'catering' | 'reviews' | 'steps')[]
) {
    return blockOf('home', {
        ...HOME,
        ...Object.fromEntries(
            names.map((name) => [name, { ...HOME[name], isShown: false }]),
        ),
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    readArticles.mockResolvedValue([{ id: '1' }]);
    readMenu.mockResolvedValue({ categories: [], dishes: [], packages: [] });
    readQuotes.mockResolvedValue([]);
});

const t = translatorIn(Locale.Dutch, 'pages.home');

describe('the parts of the home page', () => {
    it('stand there with their own words', async () => {
        expect(await readHomeData(homeWithout(), 'Home')).toMatchObject({
            articles: { items: [{ id: '1' }], title: 'Lees verder' },
            catering: { link: null, text: 'Wij koken.' },
            reviews: {
                googleUrl: 'https://reviews.example.test/',
                quotes: [],
                rating: { label: '4,8 op Google' },
            },
            shop: { text: 'Kom langs.' },
            title: 'Welkom',
            deals: [],
        });
    });

    it('go away one by one when the owner turns them off', async () => {
        const block = homeWithout('articles', 'catering', 'reviews', 'steps');
        expect(await readHomeData(block, 'Home')).toMatchObject({
            articles: { items: [], title: '' },
            catering: null,
            reviews: null,
            shop: { text: 'Kom langs.' },
            steps: { items: [], title: '' },
        });
        expect(readArticles).not.toHaveBeenCalled();
    });

    it('give a quote the drawing of its place, in every language', async () => {
        readQuotes.mockResolvedValue(
            ['Lekker', 'Sehr gut', 'لذيذ', 'Smaczne'].map((text, place) => ({
                id: String(place),
                name: `Gast ${place}`,
                photo: null,
                role: '',
                text,
            })),
        );
        const { reviews } = await readHomeData(homeWithout(), 'Home');
        expect(reviews?.quotes.map(({ drawing }) => drawing)).toEqual([
            DrawingName.Burger,
            DrawingName.Wrap,
            DrawingName.Butcher,
            DrawingName.Wrap,
        ]);
    });

    it('offer the packages of the menu in their order', async () => {
        readMenu.mockResolvedValue({
            categories: [],
            dishes: [],
            packages: [
                samplePackage({ id: 'second', position: 2 }),
                samplePackage({ id: 'first', position: 1 }),
            ],
        });
        const { deals } = await readHomeData(homeWithout(), 'Home');
        expect(deals.map(({ id }) => id)).toEqual(['first', 'second']);
    });

    it('take the name of the page without a title', async () => {
        const block = blockOf('home', { ...HOME, title: '' });
        expect((await readHomeData(block, 'Home')).title).toBe('Home');
    });
});

describe('the words of the home page', () => {
    it('make a sentence of the address', () => {
        const address = {
            city: 'Voorbeeldstad',
            latitude: null,
            locality: 'De Hal',
            longitude: null,
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        };
        expect(addressSentence(address, t)).toBe(
            'Je vindt ons in De Hal, Voorbeeldstraat 1 in Voorbeeldstad.',
        );
        expect(addressSentence({ ...address, street: '' }, t)).toBe('');
    });

    it('give each step its own drawing and leave out an empty one', () => {
        expect(stepsOf(homeWithout())).toEqual({
            items: [
                {
                    drawing: DrawingName.Pizza,
                    text: 'Uit het menu.',
                    title: 'Kies',
                },
                { drawing: DrawingName.Bag, text: '', title: 'Haal op' },
            ],
            title: 'Zo werkt het',
        });
    });
});
