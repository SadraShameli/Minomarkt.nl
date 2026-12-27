import compile from '@eloqnt/icu-minify/compile';
import formatCompiled from '@eloqnt/icu-minify/format';
import { flatTexts } from '@minomarkt/shared/tests/message-checks';
import { type Locale, LOCALES } from '@minomarkt/shared/values/locale';
import {
    _createCache,
    _createIntlFormatters,
    createTranslator,
} from 'use-intl/core';
import { describe, expect, it } from 'vitest';

import { compiledMessagesIn } from '~/lib/i18n/compiled-messages';
import { messagesIn } from '~/lib/i18n/messages';

const TAG = /<(\w+)>/g;
const VALUE = /\{(\w+)[,}]/g;
const CHOICE = /\{(\w+), select,/g;

const CASES = [
    [0, 'true'],
    [1, 'baklava'],
    [1.5, 'turkish'],
    [2, 'other'],
    [3, 'other'],
    [5, 'other'],
    [11, 'other'],
    [21, 'other'],
    [22, 'other'],
    [100, 'other'],
    [1234, 'other'],
] as const;

type Value = ((words: unknown) => string) | number | string;

const formatters = _createIntlFormatters(_createCache());

function namesIn(text: string, pattern: RegExp): string[] {
    return [...text.matchAll(pattern)].map(([, name = '']) => name);
}

function valuesFor(text: string, count: number, choice: string) {
    return Object.fromEntries<Value>([
        ...namesIn(text, VALUE).map((name) => [name, count] as const),
        ...namesIn(text, CHOICE).map((name) => [name, choice] as const),
        ...namesIn(text, TAG).map(
            (name) =>
                [
                    name,
                    (words: unknown) =>
                        `[${name}: ${[words].flat().join('')}]`,
                ] as const,
        ),
    ]);
}

function writtenFrom(locale: Locale, text: string) {
    const faults: string[] = [];
    const t = createTranslator({
        locale,
        messages: { text },
        onError: ({ message }) => faults.push(message),
    });
    const texts = CASES.map(([count, choice]) =>
        t.rich('text', valuesFor(text, count, choice)),
    );
    return { faults, texts };
}

function writtenFromCompiled(locale: Locale, text: string) {
    const message = compile(text);
    return CASES.map(([count, choice]) =>
        formatCompiled(message, locale, valuesFor(text, count, choice), {
            formatters,
        }),
    );
}

function refusedByReact(value: unknown): unknown[] {
    if (typeof value !== 'object' || value === null) {
        return [];
    }
    const isPlain =
        Array.isArray(value) ||
        Object.getPrototypeOf(value) === Object.prototype;
    return [
        ...(isPlain ? [] : [value]),
        ...Object.values(value).flatMap(refusedByReact),
    ];
}

describe('the compiled texts of the site', () => {
    it.each(LOCALES)('say the same as the written ones in %s', (locale) => {
        for (const [key, text] of flatTexts(messagesIn(locale))) {
            const { faults, texts } = writtenFrom(locale, text);
            expect(faults, key).toEqual([]);
            expect(writtenFromCompiled(locale, text), key).toEqual(texts);
        }
    });

    it.each(LOCALES)('are all there in %s, compiled once', (locale) => {
        const texts = messagesIn(locale);
        const messages = compiledMessagesIn(locale);
        expect(Object.keys(messages)).toEqual(Object.keys(texts));
        expect(messages.faults.retry).toBe(texts.faults.retry);
        expect(messages.common.period.same).toEqual(
            compile(texts.common.period.same),
        );
        expect(compiledMessagesIn(locale)).toBe(messages);
    });

    it.each(LOCALES)('may go to the browser in %s', (locale) => {
        expect(refusedByReact(compiledMessagesIn(locale))).toEqual([]);
    });
});
