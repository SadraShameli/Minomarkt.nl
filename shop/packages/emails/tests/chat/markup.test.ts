import { describe, expect, it } from 'vitest';

import {
    bold,
    code,
    italic,
    link,
    LONGEST_TEXT,
    writeHtml,
    writePlain,
} from '@minomarkt/emails/chat/markup';

const END = '\n<i>…ingekort</i>';

function visible(html: string): string {
    return html
        .replaceAll(/<[^>]+>/g, '')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&amp;', '&');
}

function openTags(html: string): string[] {
    const open: string[] = [];
    for (const [, slash, tag] of html.matchAll(/<(\/?)([a-z]+)[^>]*>/g)) {
        if (slash === '') {
            open.push(tag ?? '');
        } else {
            expect(open.pop()).toBe(tag);
        }
    }
    return open;
}

describe('writing', () => {
    it('writes every look, and signs that mean something in HTML', () => {
        expect(
            writeHtml([
                {
                    heading: 'Kop',
                    lines: [
                        ['a ', bold('b'), italic('c'), code('d')],
                        [link('Open "x"', 'https://example.test/?a=1&b=2')],
                    ],
                },
                { foldsOut: true, lines: ['1 < 2 & 3'] },
            ]),
        ).toBe(
            [
                '<b>Kop</b>\na <b>b</b><i>c</i><code>d</code>',
                '<a href="https://example.test/?a=1&amp;b=2">Open &quot;x&quot;</a>\n',
                '<blockquote expandable>1 &lt; 2 &amp; 3</blockquote>',
            ].join('\n'),
        );
    });

    it('leaves empty sections out', () => {
        expect(writeHtml([{ lines: [] }, { lines: ['a'] }])).toBe('a');
    });

    it('writes the same without tags', () => {
        expect(
            writePlain([
                { heading: 'Kop', lines: [[bold('1 < 2')]] },
                { foldsOut: true, lines: [[link('a', 'https://b.test')]] },
            ]),
        ).toBe('Kop\n1 < 2\n\na (https://b.test)');
    });
});

describe('a text that is too long', () => {
    it('stays whole at exactly the limit, counted without tags', () => {
        const html = writeHtml([
            { lines: [[bold('&'.repeat(LONGEST_TEXT))]] },
        ]);
        expect(visible(html)).toHaveLength(LONGEST_TEXT);
        expect(html).not.toContain('ingekort');
    });

    it.each([
        ['bold', [{ lines: [[bold('woord '.repeat(900))]] }]],
        ['folded', [{ foldsOut: true, lines: ['woord '.repeat(900)] }]],
        ['lines', [{ lines: Array<string>(900).fill('woord') }]],
    ])('is cut at a whole word and tag: %s', (_, sections) => {
        const html = writeHtml(sections);
        expect(html.endsWith(END)).toBe(true);
        expect(openTags(html)).toEqual([]);
        expect(visible(html).length).toBeLessThanOrEqual(LONGEST_TEXT);
        expect(visible(html)).toMatch(/woord\s*\n…ingekort$/);
    });

    it('ends before a word that does not fit', () => {
        const html = writeHtml([{ lines: ['kort ', 'x'.repeat(5000)] }]);
        expect(html).toBe(`kort${END}`);
    });
});
