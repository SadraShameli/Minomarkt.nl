import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings';
import { requestSteps } from '~/views/catering/request-steps';

const ADDRESS = { city: 'Voorbeeldstad', street: 'Voorbeeldstraat 1' };
const WORDS = {
    first: 'Je vertelt ons wat je wilt.',
    second: 'We bellen je binnen 1 dag.',
    text: 'Vul alles in!',
};

const t = translatorIn(Locale.Dutch, 'pages.catering');

describe('requestSteps', () => {
    it('adds the pickup at the shop to the two steps of the owner', () => {
        expect(requestSteps(WORDS, ADDRESS, t)).toEqual({
            steps: [
                { drawing: DrawingName.Phone, text: WORDS.first },
                { drawing: DrawingName.Chat, text: WORDS.second },
                {
                    drawing: DrawingName.Bag,
                    text: 'Je haalt je bestelling op bij Minomarkt, Voorbeeldstraat 1 in Voorbeeldstad.',
                },
            ],
            text: 'Vul alles in!',
        });
    });

    it.each([
        ['the first step', { ...WORDS, first: '' }, ADDRESS],
        ['the second step', { ...WORDS, second: '' }, ADDRESS],
        ['an address', WORDS, null],
        ['a street', WORDS, { ...ADDRESS, street: '' }],
    ])('keeps every word as normal text without %s', (_, words, address) => {
        expect(requestSteps(words, address, t)).toEqual({
            steps: [],
            text: [words.first, words.second, words.text]
                .filter(Boolean)
                .join(' '),
        });
    });
});
