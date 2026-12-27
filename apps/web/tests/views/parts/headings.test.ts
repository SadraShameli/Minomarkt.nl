import { describe, expect, it } from 'vitest';

import type { TextNode } from '~/server/content-view';
import { markSections } from '~/views/parts/headings';

import { blockOf } from '../page';

function heading(title: string, tag = 'h2'): TextNode {
    return {
        children: title
            .split('|')
            .map((text): TextNode => ({ text, type: 'text' })),
        tag,
        type: 'heading',
    };
}

function blockInText(id: string, values: object): TextNode {
    return { fields: { blockType: 'counter', id, ...values }, type: 'block' };
}

function block(id: string, values: Readonly<Record<string, unknown>>) {
    return { ...blockOf('accordion', values), id };
}

function mark(nodes: TextNode[], blocks: ReturnType<typeof block>[] = []) {
    return markSections({
        blocks,
        text: { root: { children: nodes, type: 'root' } },
    });
}

function idsOf(nodes: TextNode[], blocks?: ReturnType<typeof block>[]) {
    return mark(nodes, blocks).sections.map(({ id }) => id);
}

describe('the contents of a page', () => {
    it('gives equal titles each their own name', () => {
        expect(
            idsOf([
                heading('Bestellen'),
                heading('Bestellen'),
                heading('Bestellen'),
            ]),
        ).toEqual(['bestellen', 'bestellen-2', 'bestellen-3']);
    });

    it('makes names of signs and accents', () => {
        expect(
            idsOf([
                heading('Crème brûlée & thee'),
                heading('2. Wat zijn cookies?'),
                heading('!?'),
            ]),
        ).toEqual(['creme-brulee-thee', '2-wat-zijn-cookies', 'deel']);
    });

    it('is empty with fewer than three titles, but keeps their names', () => {
        const marked = mark([heading('Een'), heading('Twee')]);
        expect(marked.sections).toEqual([]);
        expect(marked.text?.root.children?.map(({ id }) => id)).toEqual([
            'een',
            'twee',
        ]);
    });

    it('reads a title in more than one style, and no lower titles', () => {
        const { sections } = mark([
            heading('Eten |en drinken'),
            heading('Lager', 'h3'),
            heading(' '),
            heading('Twee'),
            heading('Drie'),
        ]);
        expect(sections.map(({ title }) => title)).toEqual([
            'Eten en drinken',
            'Twee',
            'Drie',
        ]);
    });

    it('takes the titles of blocks along, in the order of the page', () => {
        const { blocks, sections } = mark(
            [heading('Tekst'), blockInText('a', { title: 'In de tekst' })],
            [
                block('b', { anchor: '#bezoek', title: 'Kom langs' }),
                block('c', { title: '' }),
                block('d', { showContent: false, title: 'Verborgen' }),
                block('e', { title: 'Tekst' }),
            ],
        );
        expect(sections).toEqual([
            { id: 'tekst', title: 'Tekst' },
            { id: 'in-de-tekst', title: 'In de tekst' },
            { id: 'bezoek', title: 'Kom langs' },
            { id: 'tekst-2', title: 'Tekst' },
        ]);
        expect(blocks.map(({ anchor }) => anchor)).toEqual([
            'bezoek',
            undefined,
            undefined,
            'tekst-2',
        ]);
    });

    it('never takes the name that the owner gave a block', () => {
        expect(
            idsOf(
                [heading('Contact'), heading('Twee'), heading('Drie')],
                [block('a', { anchor: 'contact' })],
            ),
        ).toEqual(['contact-2', 'twee', 'drie']);
    });

    it('works without a text', () => {
        expect(markSections({ blocks: [], text: null })).toEqual({
            blocks: [],
            sections: [],
            text: null,
        });
    });
});
