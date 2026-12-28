import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import {
    type AskedFile,
    browserCode,
    lateOf,
    loadedBy,
    questionOf,
    shortName,
    sitePages,
    sourceFile,
} from '@minomarkt/web/tests/followed-imports';
import { describe, expect, it } from 'vitest';

import { ORDER_WORDS, OWN_ORDER_WORDS } from '~/features/order/browser-words';
import { PARTS_OF_EVERY_PAGE } from '~/lib/i18n/message-parts';
import { dutchMessages } from '~/lib/i18n/messages/nl';

const WORDS: ReadonlyMap<string, ReadonlySet<string>> = new Map(
    Object.entries(dutchMessages).map(([part, words]) => [
        part,
        new Set(Object.keys(words)),
    ]),
);
const EVERY_PAGE: readonly string[] = PARTS_OF_EVERY_PAGE;
const LISTS: Readonly<Record<string, readonly string[]>> = {
    ORDER_WORDS,
    OWN_ORDER_WORDS,
};
const ASKED_ELSEWHERE: ReadonlyMap<string, readonly string[]> = new Map([
    ['src/features/account/sign-in/schema.ts', ['signIn.card']],
    ['src/features/order/press-answer.ts', ['order.press']],
]);

const SENT = /<PartMessages\b[^>]*?\bparts=\{\[([^\]]*)\]\}/g;
const CHOSEN = /<ChosenWords\b([^>]*)>/g;
const CHOICE = /\b(\w+)=\{(?:\[([^\]]*)\]|(\w+))\}/g;
const QUOTED = /'(\w+)'/g;
const ASKED = /\buseTranslations\(/g;
const NAMED = /\buseTranslations\(\s*'(\w+)(?:\.(\w+))?[^']*',?\s*\)/g;
const NAMELESS = /\buseTranslations\(\)/g;
const KEY_WITH_PART = /\bt(?:\.\w+)?\(\s*['`](\w+)\.(\w*)/g;
const GIVEN = /\bTranslator<'(\w+)(?:\.(\w+))?[^']*'>/g;
const OWN_NAME = /\btype (\w+) = (Translator<'[^']+'>)/g;
const CALLED = /\b(\w+)\(\s*['`](\w+)\./g;
const START_OF_KEY = /(?<!\[)['`](\w+)(?=[.'`])/g;

interface Place extends AskedFile {
    readonly senders: readonly string[];
}

function firstOf(pattern: RegExp, code: string): string[] {
    return [...code.matchAll(pattern)].map(([, name = '']) => name);
}

function wordsNamedIn(code: string, part: string): string[] {
    const words = firstOf(START_OF_KEY, code).filter((word) =>
        WORDS.get(part)?.has(word),
    );
    return ['', ...words].map((word) => `${part}.${word}`);
}

const ownNames = globSync('**/*.{ts,tsx}', { cwd: SOURCE_FOLDER }).flatMap(
    (file) =>
        [
            ...readFileSync(path.join(SOURCE_FOLDER, file), 'utf8').matchAll(
                OWN_NAME,
            ),
        ].map(([, name = '', meaning = '']) => ({
            meaning,
            name: new RegExp(`\\b${name}\\b`),
        })),
);

function givenIn(code: string): readonly RegExpExecArray[] {
    const meanings = ownNames
        .filter(({ name }) => name.test(code))
        .map(({ meaning }) => meaning);
    return [...[code, ...meanings].join('\n').matchAll(GIVEN)];
}

function wordsAskedIn(file: string, code: string): string[] {
    const named = [...code.matchAll(NAMED)];
    const nameless = [...code.matchAll(NAMELESS)].length;
    if ([...code.matchAll(ASKED)].length !== named.length + nameless) {
        throw new Error(`${file} asks for texts in a way this test cannot see`);
    }
    return [
        ...[...named, ...givenIn(code)].flatMap(([, part = '', word]) =>
            word === undefined ? wordsNamedIn(code, part) : [`${part}.${word}`],
        ),
        ...[...code.matchAll(CALLED)]
            .filter(([, part = '', word = '']) => WORDS.get(part)?.has(word))
            .map(([, part, word]) => `${part}.${word}`),
        ...(nameless === 0 ? [] : [...code.matchAll(KEY_WITH_PART)])
            .filter(([, part = '']) => WORDS.has(part))
            .map(([, part, word]) => `${part}.${word}`),
    ];
}

function partsSentBy(file: string): string[] {
    return firstOf(SENT, sourceFile(file).code).flatMap((list) =>
        firstOf(QUOTED, list),
    );
}

function chosenIn(file: string, code: string): string[] {
    return firstOf(CHOSEN, code).flatMap((choices) =>
        [...choices.matchAll(CHOICE)].flatMap(([, part, list, name = '']) => {
            const words =
                list === undefined ? LISTS[name] : firstOf(QUOTED, list);
            if (words === undefined) {
                throw new Error(`${file} sends ${name}, unknown to this test`);
            }
            return words.map((word) => `${part}.${word}`);
        }),
    );
}

function sentBy(file: string): string[] {
    return [...partsSentBy(file), ...chosenIn(file, sourceFile(file).code)];
}

function isSent(asked: string, sent: ReadonlySet<string>): boolean {
    const [part = '', word] = asked.split('.');
    return (
        sent.has(part) ||
        (word === ''
            ? [...sent].some((one) => one.startsWith(asked))
            : sent.has(asked))
    );
}

const askedBehind = new Map<string, ReadonlySet<string>>();

function wordsBehind(start: string): ReadonlySet<string> {
    const known = askedBehind.get(start);
    if (known) {
        return known;
    }
    const { files } = browserCode([start], { withLate: true });
    const found = new Set(
        [...files]
            .filter((file) => !sourceFile(file).isAction)
            .flatMap((file) =>
                wordsAskedIn(file, sourceFile(file).code).filter(
                    (asked) =>
                        !ASKED_ELSEWHERE.get(shortName(file))?.includes(asked),
                ),
            ),
    );
    askedBehind.set(start, found);
    return found;
}

function browserPlaces(starts: readonly string[]): readonly Place[] {
    const around = starts.filter(
        (file) => file.endsWith('layout.tsx') && sentBy(file).length > 0,
    );
    const found: Place[] = [];
    const seen = new Set<string>();
    const waiting: Place[] = starts.map((file) => ({
        file,
        names: null,
        senders: around,
    }));
    for (let next = waiting.pop(); next; next = waiting.pop()) {
        const question = [questionOf(next), ...next.senders].join(' ');
        if (seen.has(question)) {
            continue;
        }
        seen.add(question);
        if (sourceFile(next.file).isBrowser) {
            found.push(next);
            continue;
        }
        const senders =
            sentBy(next.file).length === 0 || next.senders.includes(next.file)
                ? next.senders
                : [...next.senders, next.file];
        waiting.push(
            ...[...loadedBy(next), ...lateOf(next.file)].map((one) => ({
                ...one,
                senders,
            })),
        );
    }
    return found;
}

const pages = sitePages().map(({ name, starts }) => ({
    name,
    places: browserPlaces(starts),
}));

describe('the texts that go to the browser with a page', () => {
    it.each(pages)('are all that $name shows', ({ places }) => {
        const missing = places.flatMap(({ file, senders }) => {
            const sent = new Set([...EVERY_PAGE, ...senders.flatMap(sentBy)]);
            return [...wordsBehind(file)]
                .filter((asked) => !isSent(asked, sent))
                .map((asked) => `${asked}, asked by ${shortName(file)}`);
        });
        expect(missing).toEqual([]);
    });

    it('are none too many', () => {
        const used = new Map<string, Set<string>>();
        for (const { file, senders } of pages.flatMap(({ places }) => places)) {
            for (const sender of ['', ...senders]) {
                const words = used.get(sender) ?? new Set();
                for (const asked of wordsBehind(file)) {
                    words.add(asked).add(asked.split('.', 1)[0] ?? '');
                }
                used.set(sender, words);
            }
        }
        const needless = [...used].flatMap(([sender, words]) =>
            (sender === '' ? EVERY_PAGE : sentBy(sender))
                .filter((sent) => !words.has(sent))
                .map((sent) => `${sent}, sent by ${sender || 'every page'}`),
        );
        expect(needless).toEqual([]);
        expect(used.size).toBeGreaterThan(1);
    });

    it('are found when a page chooses them word by word', () => {
        const code =
            "<ChosenWords account={['claim', 'frame']} order={ORDER_WORDS}>";
        expect(chosenIn('one.tsx', code)).toEqual([
            'account.claim',
            'account.frame',
            ...ORDER_WORDS.map((word) => `order.${word}`),
        ]);
        expect(() =>
            chosenIn('one.tsx', '<ChosenWords order={OTHER}>'),
        ).toThrow('one.tsx');
        expect(isSent('order.pay', new Set(['order.facts']))).toBe(false);
        expect(isSent('order.', new Set(['order.facts']))).toBe(true);
        expect(isSent('order.pay', new Set(['order']))).toBe(true);
    });

    it('are found behind an own name for the texts of a part', () => {
        expect(ownNames.length).toBeGreaterThan(5);
        expect(
            wordsAskedIn('one.ts', "(t: AccountTexts) => t('claim.once')"),
        ).toEqual(['account.', 'account.claim']);
    });

    it('are found in every way the code asks for them', () => {
        expect(
            wordsAskedIn(
                'one.tsx',
                "useTranslations('cart.line'); useTranslations(); t('menu.card.only'); t(`common.dish.${label}`); t('failed.once')",
            ),
        ).toEqual(['cart.line', 'menu.card', 'common.dish']);
        expect(
            wordsAskedIn(
                'one.tsx',
                "useTranslations('order'); t('facts.day'); t(`pay.${way}`); t('failed.once')",
            ),
        ).toEqual(['order.', 'order.facts', 'order.pay']);
        expect(() => wordsAskedIn('one.tsx', 'useTranslations(name)')).toThrow(
            'one.tsx',
        );
    });
});
