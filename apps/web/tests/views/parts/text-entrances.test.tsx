import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TextNode } from '~/server/content-view';
import { SiteText } from '~/views/parts/site-text';
import { adaptWith, isAtTop, isInTopList } from '~/views/parts/text-entrances';

function words(text: string): TextNode {
    return { format: 0, text, type: 'text' };
}

function item(...children: TextNode[]): TextNode {
    return { children, type: 'listitem', value: 1 };
}

function bullets(...children: TextNode[]): TextNode {
    return { children, listType: 'bullet', tag: 'ul', type: 'list' };
}

const TEXT = {
    root: {
        children: [
            { children: [words('Eerste zin')], type: 'paragraph' },
            {
                children: [words('Over halal')],
                id: 'over-halal',
                tag: 'h2',
                type: 'heading',
            },
            bullets(item(words('Boven')), item(bullets(item(words('Diep'))))),
        ],
        type: 'root',
    },
};

function effectOf(element: Element | null): string | null {
    return element instanceof HTMLElement
        ? (element.dataset.enter ?? null)
        : null;
}

describe('the entrances in a text', () => {
    it('move each line, title and item of the first level', () => {
        const { container } = render(<SiteText entersByPart text={TEXT} />);
        expect(effectOf(container.querySelector('p'))).toBe('rise');
        const title = screen.getByRole('heading', { name: 'Over halal' });
        expect(effectOf(title)).toBe('title');
        expect(title.id).toBe('over-halal');
        const [first, second, deep] = container.querySelectorAll('li');
        expect([first, second].map((li) => effectOf(li ?? null))).toEqual([
            'rise',
            'rise',
        ]);
        expect(effectOf(deep ?? null)).toBeNull();
        expect(effectOf(container.querySelector('ul'))).toBeNull();
    });

    it('are not there unless a view asks for them', () => {
        const { container } = render(<SiteText text={TEXT} />);
        expect(container.querySelector('[data-enter]')).toBeNull();
    });
});

describe('adapting the parts of a text', () => {
    it('changes only the wanted parts of the first level', () => {
        const mark = (shown: { readonly props: object }) => (
            <i {...shown.props} />
        );
        const { container } = render(
            <SiteText
                adapt={(converters) => ({
                    ...converters,
                    listitem: adaptWith(converters.listitem, isInTopList, mark),
                    paragraph: adaptWith(converters.paragraph, isAtTop, mark),
                })}
                text={TEXT}
            />,
        );
        expect(container.querySelector('p')).toBeNull();
        expect(container.querySelectorAll('i')).toHaveLength(3);
        expect(container.querySelector('li')?.textContent).toBe('Diep');
    });
});
