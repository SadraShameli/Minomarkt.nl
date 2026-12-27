import { beforeEach, describe, expect, it, vi } from 'vitest';

import { quotesOf } from '~/views/parts/quotes-of';

import { blockOf } from '../page';

const { readQuotes } = vi.hoisted(() => ({ readQuotes: vi.fn() }));

vi.mock('~/server/content/quotes-and-logos', () => ({ readQuotes }));

function quote(id: string, changes: object = {}) {
    return {
        id,
        name: `Naam ${id}`,
        photo: null,
        role: '',
        text: 'Lekker gegeten.',
        ...changes,
    };
}

function quotesOfBlock(...ids: string[]) {
    return quotesOf(
        blockOf('slider-quote', { quotes: ids.map((id) => ({ id })) }),
    );
}

beforeEach(() => {
    readQuotes.mockResolvedValue([quote('1'), quote('2'), quote('3')]);
});

describe('the quotes of a block', () => {
    it('keeps the order of the chosen quotes', async () => {
        const quotes = await quotesOfBlock('3', '99', '1');
        expect(quotes.map(({ id }) => id)).toEqual(['3', '1']);
    });

    it('takes all quotes when none is chosen', async () => {
        expect(await quotesOfBlock()).toHaveLength(3);
    });

    it('leaves out a quote without text or with only emoji', async () => {
        readQuotes.mockResolvedValue([
            quote('1', { text: '' }),
            quote('2', { text: '👍🏽 ❤️' }),
            quote('3'),
        ]);
        expect((await quotesOfBlock()).map(({ id }) => id)).toEqual(['3']);
    });

    it('takes emoji out of the text', async () => {
        readQuotes.mockResolvedValue([
            quote('1', { text: 'Top 👨‍🍳 eten,\n5 van 5! 🔥' }),
        ]);
        expect(await quotesOfBlock()).toMatchObject([
            { text: 'Top eten, 5 van 5!' },
        ]);
    });

    it('shows a role only when it differs from the name', async () => {
        readQuotes.mockResolvedValue([
            quote('1', { name: 'Google', role: 'google ' }),
            quote('2', { name: 'Sam', role: 'Vaste klant' }),
        ]);
        expect(await quotesOfBlock()).toMatchObject([
            { role: '' },
            { role: 'Vaste klant' },
        ]);
    });
});
