import { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';
import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { choiceCookie } from '@minomarkt/web/tests/cookies';
import { describe, expect, it, vi } from 'vitest';

import { readOrderMeasuring } from '~/features/measuring/order-measuring';

vi.mock('~/features/consent/consent', () => ({ onConsentChange: vi.fn() }));

const MEASUREMENT_ID = 'G-INVENTED1';
const VISITOR = '_ga=GA1.1.1234567890.1700000000';
const VISIT = '_ga_INVENTED1=GS1.1.1700000001.3.1.1700000099.0.0.0';
const CLICKS = `mino_algolia_attribution=${encodeURIComponent(
    JSON.stringify([['prod_1', 'query', 'site_1']]),
)}`;
const ALGOLIA = `_ALGOLIA=anonymous-invented; ${CLICKS}`;
const ALL = `${VISITOR}; ${VISIT}; ${ALGOLIA}`;

function read(...cookies: string[]): OrderMeasuring {
    return OrderMeasuring.parse(
        readOrderMeasuring(cookies.join('; '), MEASUREMENT_ID),
    );
}

describe('what an order keeps', () => {
    it('keeps the numbers of Google before a choice, nothing of Algolia', () => {
        expect(read(ALL)).toEqual({
            statistics: MeasuringChoice.NotChosen,
            marketing: false,
            clientId: '1234567890.1700000000',
            sessionId: '1700000001',
        });
    });

    it('also keeps the clicks at Algolia after a yes', () => {
        expect(read(choiceCookie(['statistics', 'marketing']), ALL)).toEqual({
            statistics: MeasuringChoice.Yes,
            marketing: true,
            clientId: '1234567890.1700000000',
            sessionId: '1700000001',
            algoliaToken: 'anonymous-invented',
            algoliaClicks: [
                { dishId: 'prod_1', queryNumber: 'query', listName: 'site_1' },
            ],
        });
    });

    it.each([
        [choiceCookie([]), false],
        [choiceCookie(['marketing']), true],
    ])('keeps no number after a refusal: %s', (choice, marketing) => {
        expect(readOrderMeasuring(`${choice}; ${ALL}`, MEASUREMENT_ID)).toEqual(
            { statistics: MeasuringChoice.Refused, marketing },
        );
    });

    it.each([
        ['GS1.1.1700000001.3.1.1700000099.0.0.0', '1700000001'],
        ['GS2.1.s1700000001$o3$g1$t1700000099$j60$l0$h0', '1700000001'],
        ['GS2.1.o3$g1', null],
        ['broken', null],
    ])('reads the visit in %s', (value, sessionId) => {
        expect(read(VISITOR, `_ga_INVENTED1=${value}`)).toMatchObject({
            sessionId,
        });
    });

    it.each(['_ga=broken', '_ga=GA1.1.invented', '_ga=GA1.1.12', ''])(
        'has no visitor with the cookie %s',
        (cookie) => {
            expect(read(cookie)).toMatchObject({ clientId: null });
        },
    );

    it('takes no visit of another account, or without an account', () => {
        const other = '_ga_OTHER=GS1.1.1700000001.3';
        expect(read(VISITOR, other)).toMatchObject({ sessionId: null });
        expect(readOrderMeasuring(ALL, '')).toMatchObject({ sessionId: null });
    });

    it('takes no broken clicks or token', () => {
        expect(
            read(
                choiceCookie(['statistics']),
                '_ALGOLIA=someone@example.test',
                'mino_algolia_attribution=%7Bbroken',
            ),
        ).toMatchObject({ algoliaToken: null, algoliaClicks: [] });
    });
});
