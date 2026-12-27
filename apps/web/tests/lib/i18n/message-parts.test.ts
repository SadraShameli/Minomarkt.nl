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

import { PARTS_OF_EVERY_PAGE } from '~/lib/i18n/message-parts';
import { dutchMessages } from '~/lib/i18n/messages/nl';

const PARTS: ReadonlySet<string> = new Set(Object.keys(dutchMessages));
const EVERY_PAGE: readonly string[] = PARTS_OF_EVERY_PAGE;
const CHECKOUT_FORM = 'src/features/checkout/on-demand.tsx';
const CHECKOUT_LAYOUT = 'src/app/[locale]/(checkout)/layout.tsx';

const SENT = /<PartMessages\b[^>]*?\bparts=\{\[([^\]]*)\]\}/g;
const ASKED = /\buseTranslations\(/g;
const NAMED = /\buseTranslations\(\s*'(\w+)[^']*',?\s*\)/g;
const NAMELESS = /\buseTranslations\(\)/g;
const KEY_WITH_PART = /\bt(?:\.\w+)?\(\s*['`](\w+)\./g;

interface Place extends AskedFile {
    readonly senders: readonly string[];
}

function firstOf(pattern: RegExp, code: string): string[] {
    return [...code.matchAll(pattern)].map(([, name = '']) => name);
}

function partsAskedIn(file: string, code: string): string[] {
    const named = firstOf(NAMED, code);
    const nameless = [...code.matchAll(NAMELESS)].length;
    if ([...code.matchAll(ASKED)].length !== named.length + nameless) {
        throw new Error(`${file} asks for texts in a way this test cannot see`);
    }
    return nameless === 0
        ? named
        : [
              ...named,
              ...firstOf(KEY_WITH_PART, code).filter((name) => PARTS.has(name)),
          ];
}

function partsSentBy(file: string): string[] {
    return firstOf(SENT, sourceFile(file).code).flatMap((list) =>
        firstOf(/'(\w+)'/g, list),
    );
}

const askedBehind = new Map<string, ReadonlySet<string>>();

function partsBehind(start: string): ReadonlySet<string> {
    const known = askedBehind.get(start);
    if (known) {
        return known;
    }
    const { files } = browserCode([start], { withLate: true });
    const found = new Set(
        [...files]
            .filter((file) => !sourceFile(file).isAction)
            .flatMap((file) => partsAskedIn(file, sourceFile(file).code)),
    );
    askedBehind.set(start, found);
    return found;
}

function browserPlaces(starts: readonly string[]): readonly Place[] {
    const around = starts.filter(
        (file) =>
            file.endsWith('layout.tsx') && partsSentBy(file).length > 0,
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
            partsSentBy(next.file).length === 0 ||
            next.senders.includes(next.file)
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

function isDrawn({ file, senders }: Place): boolean {
    return (
        shortName(file) !== CHECKOUT_FORM ||
        senders.some((sender) => shortName(sender) === CHECKOUT_LAYOUT)
    );
}

describe('the texts that go to the browser with a page', () => {
    it.each(pages)('are all that $name shows', ({ places }) => {
        const missing = places.filter(isDrawn).flatMap(({ file, senders }) => {
            const sent = new Set([
                ...EVERY_PAGE,
                ...senders.flatMap(partsSentBy),
            ]);
            return [...partsBehind(file)]
                .filter((part) => !sent.has(part))
                .map((part) => `${part}, asked by ${shortName(file)}`);
        });
        expect(missing).toEqual([]);
    });

    it('are none too many', () => {
        const used = new Map<string, Set<string>>();
        for (const { file, senders } of pages.flatMap(({ places }) => places)) {
            for (const sender of ['', ...senders]) {
                const parts = used.get(sender) ?? new Set();
                partsBehind(file).forEach((part) => parts.add(part));
                used.set(sender, parts);
            }
        }
        const needless = [...used].flatMap(([sender, parts]) =>
            (sender === '' ? EVERY_PAGE : partsSentBy(sender))
                .filter((part) => !parts.has(part))
                .map((part) => `${part}, sent by ${sender || 'every page'}`),
        );
        expect(needless).toEqual([]);
        expect(used.size).toBeGreaterThan(1);
    });

    it('are found in every way the code asks for them', () => {
        expect(
            partsAskedIn(
                'one.tsx',
                "useTranslations('cart.line'); useTranslations(); t('menu.card.only'); t(`common.dish.${label}`); t('failed.once')",
            ),
        ).toEqual(['cart', 'menu', 'common']);
        expect(() => partsAskedIn('one.tsx', 'useTranslations(name)')).toThrow(
            'one.tsx',
        );
    });
});
