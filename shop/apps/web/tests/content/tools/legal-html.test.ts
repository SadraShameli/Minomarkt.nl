import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { textFromLegalHtml } from '~/content/tools/legal-html';

function nodesOf(html: string) {
    return textFromLegalHtml(html).root.children;
}

describe('a legal text', () => {
    it('keeps slanted and bold words, links and signs', () => {
        expect(
            nodesOf(
                '<p><em>Kip &amp; kalf</em></p><p><strong>Bel</strong> <a href="tel:+31600000000">ons</a><br>Nu</p>',
            ),
        ).toMatchObject([
            {
                children: [{ format: 2, text: 'Kip & kalf' }],
                type: 'paragraph',
            },
            {
                children: [
                    { format: 1, text: 'Bel' },
                    { text: ' ' },
                    {
                        children: [{ text: 'ons' }],
                        fields: { url: 'tel:+31600000000' },
                        type: 'link',
                    },
                    { type: 'linebreak' },
                    { text: 'Nu' },
                ],
            },
        ]);
    });

    it('keeps the place of words that follow a setting', () => {
        expect(
            nodesOf('<p>Je mandje <span data-block="cart-period"></span>.</p>'),
        ).toMatchObject([
            {
                children: [
                    { text: 'Je mandje ' },
                    {
                        fields: { blockType: 'cart-period' },
                        type: 'inlineBlock',
                    },
                    { text: '.' },
                ],
            },
        ]);
        expect(() => nodesOf('<p><span>Los</span></p>')).toThrow('<span>');
    });

    it('marks every line about a service that may be off', () => {
        const file = new URL(
            '../../../../../infra/legal/privacybeleid.html',
            import.meta.url,
        );
        const html = readFileSync(fileURLToPath(file), 'utf8');
        const lines = html
            .split('\n')
            .filter((line) => /\bsms\b|Bird|Postcode\.eu/i.test(line));
        expect(lines).toHaveLength(3);
        for (const line of lines) {
            expect(line).toMatch(
                /^<(li|p)><span data-block="only-with-(sms|address-search)">/,
            );
        }
    });

    it('puts folds in a row in one accordion', () => {
        const fold = (name: string) =>
            `<details>\n<summary>${name}</summary>\n<ul><li>Naam</li></ul>\n</details>\n`;
        const nodes = nodesOf(
            `<h2>Kop</h2>${fold('Een')}${fold('Twee')}<h3>Tussen</h3>${fold('Drie')}`,
        );
        expect(nodes).toMatchObject([
            { tag: 'h2', type: 'heading' },
            {
                fields: {
                    blockType: 'accordion',
                    items: [
                        {
                            answer: { root: { children: [{ type: 'list' }] } },
                            question: 'Een',
                        },
                        { question: 'Twee' },
                    ],
                    useQuestions: false,
                },
                type: 'block',
            },
            { tag: 'h3' },
            { fields: { items: [{ question: 'Drie' }] } },
        ]);
    });

    it('gives the switches the place that the privacy page links to', () => {
        expect(
            nodesOf('<div data-block="consent-switches"></div>'),
        ).toMatchObject([
            {
                fields: {
                    anchor: 'toestemming',
                    blockType: 'consent-switches',
                },
            },
        ]);
    });

    it.each([
        '<table></table>',
        '<p>Kijk <img src="x"></p>',
        '<div>Los</div>',
        'Los',
        '<p>&euro;</p>',
        '<details><p>Zonder titel</p></details>',
    ])('refuses %s, so no word is lost', (html) => {
        expect(() => nodesOf(html)).toThrow();
    });

    it.each(['privacybeleid', 'cookiebeleid'])(
        'keeps every word of the %s',
        (name) => {
            const file = new URL(
                `../../../../../infra/legal/${name}.html`,
                import.meta.url,
            );
            const html = readFileSync(fileURLToPath(file), 'utf8');
            const words: string[] = [];
            JSON.stringify(nodesOf(html), (key, value: unknown) => {
                if ((key === 'text' || key === 'question') && value) {
                    words.push(String(value));
                }
                return value;
            });
            const letters = (text: string) => text.replaceAll(/\s+/g, '');
            const wanted = letters(
                html.replaceAll(/<[^>]+>/g, '').replaceAll('&amp;', '&'),
            );
            expect(letters(words.join('')).length).toBe(wanted.length);
        },
    );
});
