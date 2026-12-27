import { text as readText } from 'node:stream/consumers';

import { ProblemCode } from '@minomarkt/shared/problems';
import { FormKind } from '@minomarkt/shared/values/requests';
import { screen } from '@testing-library/react';
import { prerenderToNodeStream } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Form } from '~/blocks/form/form';
import { BlockPlace } from '~/views/types';

import { blockOf, NO_SEARCH, openPage } from '../views/page';

const { readMenu, readPageLinks } = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readPageLinks: vi.fn(),
}));

vi.mock('~/features/requests', () => ({
    NewsletterForm: () => <p>Nieuwsbrief</p>,
    RequestForm: (props: Record<'form' | 'privacyUrl' | 'title', string>) => (
        <p>{`${props.form} ${props.title} ${props.privacyUrl}`}</p>
    ),
}));
vi.mock('~/server/content', () => ({ readPageLinks }));
vi.mock('~/server/shop', () => ({ readMenu }));

const PHOTO = { address: '/invented.jpg', alternativeText: '', id: 'photo' };

const VALUES = {
    amountsArticle: {
        address: '/kennisbank/hoeveel-eten/',
        id: '1',
        name: 'Hoeveel eten heb je nodig?',
    },
    amountsTitle: 'Hoeveel eten',
    form: FormKind.Catering,
    portions: [
        { advice: 'Eén per persoon.', dish: 'pizza', name: "Pizza's" },
        { advice: null, dish: 'gone', name: 'Kapsalon' },
        { advice: null, dish: 'plain', name: 'Salades' },
    ],
    text: 'Vertel ons wat je nodig hebt.',
    title: 'Vraag catering aan',
};

async function show(
    changes: Readonly<Record<string, unknown>> = {},
): Promise<string> {
    const block = blockOf('form', { ...VALUES, ...changes });
    const { prelude } = await prerenderToNodeStream(
        await Form({
            block,
            page: openPage({ blocks: [block] }),
            place: BlockPlace.Part,
            searchParams: NO_SEARCH,
        }),
    );
    document.body.innerHTML = await readText(prelude);
    return document.body.textContent ?? '';
}

beforeEach(() => {
    readMenu.mockResolvedValue({
        dishes: [
            { id: 'pizza', photo: PHOTO },
            { id: 'plain', photo: null },
        ],
    });
    readPageLinks.mockResolvedValue({ privacy: { address: '/privacy/' } });
});

describe('the block Formulier', () => {
    it('shows the chosen form with its title and text', async () => {
        const text = await show();

        expect(text).toContain('catering Vraag catering aan /privacy/');
        expect(text).toContain('Vertel ons wat je nodig hebt.');
    });

    it('leaves out a dish that is gone or has no photo', async () => {
        await show();

        expect(
            screen
                .getAllByRole('heading', { level: 3 })
                .map(({ textContent }) => textContent),
        ).toEqual(["Pizza's"]);
    });

    it('links to the article with its title', async () => {
        await show();

        expect(
            screen
                .getByRole('link', { name: 'Hoeveel eten heb je nodig?' })
                .getAttribute('href'),
        ).toBe('/kennisbank/hoeveel-eten/');
    });

    it('leaves the part out without dishes', async () => {
        expect(await show({ portions: [] })).not.toContain('Hoeveel eten');
    });

    it('still shows the form when the menu is silent', async () => {
        readMenu.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        const text = await show();

        expect(text).not.toContain('Hoeveel eten');
        expect(text).toContain('catering Vraag catering aan');
    });

    it('shows the newsletter in one line', async () => {
        expect(await show({ form: FormKind.Newsletter })).toContain(
            'Nieuwsbrief',
        );
    });
});
