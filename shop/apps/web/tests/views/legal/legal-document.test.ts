import { describe, expect, it, vi } from 'vitest';

import type { TextNode, TextView } from '~/server/content';
import { consentPlace, splitIntroduction } from '~/views/legal/legal-document';

vi.mock('server-only', () => ({}));

const ITALIC = 2;

function words(text: string, format = 0): TextNode {
    return { format, text, type: 'text' };
}

function textOf(...children: TextNode[]): TextView {
    return { root: { children, type: 'root' } };
}

const HEADING: TextNode = { id: 'toestemming-7', tag: 'h2', type: 'heading' };
const SWITCHES: TextNode = {
    fields: {
        anchor: 'toestemming',
        blockType: 'consent-switches',
        id: 'block-1',
    },
    type: 'block',
};

describe('splitIntroduction', () => {
    const rest: TextNode = { children: [words('Rest')], type: 'paragraph' };

    it('takes the first slanted sentence out of the text', () => {
        const slanted: TextNode = {
            children: [words('Bijgewerkt op ', ITALIC), words('vandaag.', 3)],
            type: 'paragraph',
        };
        expect(splitIntroduction(textOf(slanted, rest))).toEqual({
            introduction: 'Bijgewerkt op vandaag.',
            text: textOf(rest),
        });
    });

    it.each([
        ['partly slanted', [words('Dit ', ITALIC), words('niet')]],
        ['empty', []],
    ])('leaves a first sentence that is %s', (_, children) => {
        const text = textOf({ children, type: 'paragraph' }, rest);
        expect(splitIntroduction(text)).toEqual({ introduction: '', text });
    });

    it('works without a text', () => {
        expect(splitIntroduction(null)).toEqual({
            introduction: '',
            text: null,
        });
    });
});

describe('consentPlace', () => {
    it('gives the title above the switches', () => {
        expect(
            consentPlace({ blocks: [], text: textOf(HEADING, SWITCHES) }),
        ).toBe('toestemming-7');
    });

    it('gives the anchor of the switches without a title', () => {
        expect(consentPlace({ blocks: [], text: textOf(SWITCHES) })).toBe(
            'toestemming',
        );
        expect(
            consentPlace({
                blocks: [
                    {
                        anchor: 'toestemming',
                        blockType: 'consent-switches',
                        id: 'block-2',
                    },
                ],
                text: null,
            }),
        ).toBe('toestemming');
    });

    it('is empty on a page without switches', () => {
        expect(consentPlace({ blocks: [], text: textOf(HEADING) })).toBeNull();
    });
});
