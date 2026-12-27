import { describe, expect, it } from 'vitest';

import { textOfPage } from '~/content/start-data/page-text';

describe('the text of an invented page', () => {
    it('is nothing without parts', () => {
        expect(textOfPage([])).toBeNull();
    });

    it('has a slanted introduction, titles, folds and blocks in their order', () => {
        const text = textOfPage([
            { kind: 'introduction', text: 'Vooraf' },
            { kind: 'title', text: 'Kop' },
            { kind: 'paragraph', text: 'Regel' },
            {
                folds: [{ answer: 'Antwoord', question: 'Vraag' }],
                kind: 'folds',
            },
            { block: 'cookie-list', kind: 'block' },
            { block: 'consent-switches', kind: 'block' },
        ]);
        expect(text?.root.children).toMatchObject([
            { children: [{ format: 2, text: 'Vooraf' }], type: 'paragraph' },
            { children: [{ text: 'Kop' }], tag: 'h2', type: 'heading' },
            { children: [{ format: 0, text: 'Regel' }], type: 'paragraph' },
            {
                fields: {
                    blockType: 'accordion',
                    items: [{ question: 'Vraag' }],
                    useQuestions: false,
                },
            },
            { fields: { blockType: 'cookie-list' } },
            {
                fields: {
                    anchor: 'toestemming',
                    blockType: 'consent-switches',
                },
            },
        ]);
    });
});
