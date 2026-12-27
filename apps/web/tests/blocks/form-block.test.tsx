import { text as readText } from 'node:stream/consumers';

import { FormKind } from '@minomarkt/shared/values/requests';
import { prerenderToNodeStream } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Form } from '~/blocks/form/form';
import { BlockPlace } from '~/views/types';

import { blockOf, NO_SEARCH, openPage } from '../views/page';

const { readPageLinks } = vi.hoisted(() => ({ readPageLinks: vi.fn() }));

vi.mock('~/features/requests', () => ({
    NewsletterForm: () => <p>Nieuwsbrief</p>,
    RequestForm: (props: Record<'form' | 'privacyUrl' | 'title', string>) => (
        <p>{`${props.form} ${props.title} ${props.privacyUrl}`}</p>
    ),
}));
vi.mock('~/server/content/page-links', () => ({ readPageLinks }));

const VALUES = {
    form: FormKind.Catering,
    text: 'Vertel ons wat je nodig hebt.',
    title: 'Vraag catering aan',
};

async function show(
    changes: Readonly<Record<string, unknown>> = {},
): Promise<string> {
    const block = blockOf('form', { ...VALUES, ...changes });
    const { prelude } = await prerenderToNodeStream(
        Form({
            block,
            page: openPage({ blocks: [block] }),
            place: BlockPlace.Part,
            searchParams: NO_SEARCH,
        }),
    );
    document.body.innerHTML = await readText(prelude);
    return document.body.textContent;
}

beforeEach(() => {
    readPageLinks.mockResolvedValue({ privacy: { address: '/privacy/' } });
});

describe('the block Formulier', () => {
    it('shows the chosen form with its title and text', async () => {
        const text = await show();

        expect(text).toContain('catering Vraag catering aan /privacy/');
        expect(text).toContain('Vertel ons wat je nodig hebt.');
    });

    it('shows the newsletter in one line', async () => {
        expect(await show({ form: FormKind.Newsletter })).toContain(
            'Nieuwsbrief',
        );
    });
});
