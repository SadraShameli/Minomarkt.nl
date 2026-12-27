import 'server-only';

import compile from '@eloqnt/icu-minify/compile';
import type { Locale } from '@minomarkt/shared/values/locale';

import { type Messages, messagesIn } from './messages';

const compiled = new WeakMap<Messages, Messages>();

function compiledTexts(texts: object): object {
    return Object.fromEntries(
        Object.entries(texts).map(([name, text]: [string, object | string]) => [
            name,
            typeof text === 'string' ? compile(text) : compiledTexts(text),
        ]),
    );
}

export function compiledMessagesIn(locale: Locale): Messages {
    const texts = messagesIn(locale);
    const known = compiled.get(texts);
    if (known !== undefined) {
        return known;
    }
    const messages = Object.assign(
        { ...texts },
        structuredClone(compiledTexts(texts)),
    );
    compiled.set(texts, messages);
    return messages;
}
