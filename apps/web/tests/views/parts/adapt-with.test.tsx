import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TextNode } from '~/server/content';
import { SiteText } from '~/views/parts/site-text';
import {
    adaptWith,
    isAtTop,
    isInTopList,
} from '~/views/parts/text-entrances';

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
            { children: [words('Zin')], type: 'paragraph' },
            bullets(item(words('Boven')), item(bullets(item(words('Diep'))))),
        ],
        type: 'root',
    },
};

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
