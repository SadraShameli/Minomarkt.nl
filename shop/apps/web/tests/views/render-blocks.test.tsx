import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Blocks, PageText, ScreenView } from '~/views/render-blocks';
import type { BlockProps } from '~/views/types';

import { blockOf, NO_SEARCH, openPage } from './page';

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }));

vi.mock('@sentry/nextjs', () => ({ captureException }));
vi.mock('~/content/lists/made-views', () => {
    const Shown = ({ block, place }: BlockProps) => (
        <p>{`${block.id} ${place}`}</p>
    );
    return {
        blockViews: {
            broken: () => {
                throw new Error('Kapot');
            },
            cart: Shown,
            counter: Shown,
        },
    };
});

function counter(id: string, anchor: string | null = null) {
    return { ...blockOf('counter', { anchor }), id };
}

function show(...blocks: ReturnType<typeof counter>[]) {
    const page = openPage({ blocks });
    render(<Blocks blocks={blocks} page={page} searchParams={NO_SEARCH} />);
}

function idsOnPage(): string[] {
    return [...document.querySelectorAll('[id]')].map(({ id }) => id);
}

describe('the blocks of a page', () => {
    it('gives a place the name of its anchor, without the sign', () => {
        show(counter('a', ' #bezoek '));
        expect(document.querySelector('#bezoek')?.textContent).toBe('a part');
    });

    it.each([null, '', ' # '])('leaves out the empty anchor %j', (anchor) => {
        show(counter('a', anchor));
        expect(idsOnPage()).toEqual([]);
    });

    it('gives a name that is used twice to the first block', () => {
        show(counter('a', 'bezoek'), counter('b', '#bezoek'));
        expect(idsOnPage()).toEqual(['bezoek']);
        expect(document.querySelector('#bezoek')?.textContent).toBe('a part');
    });

    it('counts the blocks in the text of the page too', () => {
        const inText = counter('a', 'bezoek');
        const below = counter('b', 'bezoek');
        const page = openPage({
            blocks: [below],
            text: {
                root: {
                    children: [{ fields: inText, type: 'block' }],
                    type: 'root',
                },
            },
        });
        render(
            <>
                <PageText page={page} searchParams={NO_SEARCH} />
                <Blocks
                    blocks={page.blocks}
                    page={page}
                    searchParams={NO_SEARCH}
                />
            </>,
        );
        expect(document.querySelector('#bezoek')?.textContent).toBe('a part');
        expect(screen.getByText('b part')).toBeTruthy();
        expect(idsOnPage()).toEqual(['bezoek']);
    });

    it('goes on without a block that fails, and reports its name', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        show({ ...blockOf('broken'), id: 'x' }, counter('b'));
        expect(screen.getByText('b part')).toBeTruthy();
        expect(captureException).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'The block broken failed' }),
        );
    });
});

describe('a page with a screen block', () => {
    it('gives that block the whole page', () => {
        const page = openPage({
            blocks: [counter('a'), blockOf('cart', { anchor: 'mand' })],
        });
        render(<ScreenView page={page} searchParams={NO_SEARCH} />);
        expect(document.body.textContent).toBe('cart whole');
        expect(idsOnPage()).toEqual(['mand']);
    });
});
