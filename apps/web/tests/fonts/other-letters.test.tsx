import { text as readText } from 'node:stream/consumers';

import { flatTexts } from '@minomarkt/shared/tests/message-checks';
import { LOCALES } from '@minomarkt/shared/values/locale';
import { prerenderToNodeStream } from 'react-dom/static';
import { expect, it } from 'vitest';

import { OtherLetters } from '~/fonts/other-letters';
import { messagesIn } from '~/lib/i18n/messages';

const FACE = /src:url\('([^']+)'\)[^;]*;unicode-range:([^}]+)\}/g;
const AHEAD = /<link rel="preload"[^>]*>/g;
const HEX = 16;

function holds(signs: string, letter: string): boolean {
    const code = letter.codePointAt(0) ?? 0;
    return signs.split(', ').some((range) => {
        const [first = '', last = first] = range.slice('U+'.length).split('-');
        return (
            code >= Number.parseInt(first, HEX) &&
            code <= Number.parseInt(last, HEX)
        );
    });
}

it.each(LOCALES)('a page in %s loads its own letters ahead', async (locale) => {
    const { prelude } = await prerenderToNodeStream(
        <html lang={locale}>
            <head>
                <OtherLetters locale={locale} />
            </head>
            <body />
        </html>,
    );
    const page = await readText(prelude);
    const letters = new Set(
        flatTexts(messagesIn(locale)).flatMap(
            ([, words]) => words.match(/\p{Letter}/gu) ?? [],
        ),
    );
    const faces = [...page.matchAll(FACE)].map(([, file = '', signs = '']) => ({
        file,
        signs,
    }));
    const ahead = page.match(AHEAD) ?? [];

    expect(faces).toHaveLength(3);
    for (const { file, signs } of faces) {
        const isNeeded = [...letters].some((letter) => holds(signs, letter));
        const link = ahead.find((one) => one.includes(`href="${file}"`));
        expect(link !== undefined, file).toBe(isNeeded);
        expect(link ?? 'crossorigin').toContain('crossorigin');
    }
});
