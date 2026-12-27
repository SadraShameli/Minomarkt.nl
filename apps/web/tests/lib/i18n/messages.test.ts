import {
    flatTexts,
    messageFaults,
} from '@minomarkt/shared/tests/message-checks';
import { LOCALES } from '@minomarkt/shared/values/locale';
import { createTranslator } from 'use-intl/core';
import { describe, expect, it } from 'vitest';

import { pickParts } from '~/lib/i18n/message-parts';
import { messagesIn } from '~/lib/i18n/messages';
import { dutchMessages } from '~/lib/i18n/messages/nl';

const STRAIGHT_APOSTROPHE = /\p{L}'\p{L}/u;

const ANY_VALUE = new Proxy(
    {},
    {
        get: () => 1,
        getOwnPropertyDescriptor: () => ({
            configurable: true,
            enumerable: true,
        }),
        has: () => true,
    },
);

describe('the texts of the site', () => {
    it('are the same ones in every language', () => {
        expect(messageFaults(dutchMessages, messagesIn)).toEqual([]);
    });

    it.each(LOCALES)('can all be written in %s', (locale) => {
        const faults: string[] = [];
        for (const [key, text] of flatTexts(messagesIn(locale))) {
            if (text.includes('<')) {
                continue;
            }
            const t = createTranslator({
                locale,
                messages: { text },
                onError: ({ message }) => faults.push(`${key}: ${message}`),
            });
            t('text', ANY_VALUE);
        }
        expect(faults).toEqual([]);
    });

    it.each(LOCALES)('have no straight apostrophe in %s', (locale) => {
        const faults = flatTexts(messagesIn(locale)).filter(([, text]) =>
            STRAIGHT_APOSTROPHE.test(text),
        );
        expect(faults).toEqual([]);
    });

    it('go to the browser per part', () => {
        expect(
            Object.keys(pickParts(messagesIn('tr'), ['frame', 'opening'])),
        ).toEqual(['frame', 'opening']);
    });
});
