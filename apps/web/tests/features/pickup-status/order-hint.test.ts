import type { OtherDay, ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { Locale } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { openingAt } from '~/components/page/opening-text';
import {
    isOrderingOn,
    openingWithHint,
    pickupWindowText,
} from '~/features/pickup-status/order-hint';

const WORDS = translatorIn(Locale.Dutch, 'common');
const FIXED_SPACE = /\u00A0/g;
const FOR_TODAY = 'Nu open tot 21:00. Vandaag afhalen? Bestel dan voor 20:15.';
const FOR_TOMORROW = 'Afhalen van 12:00 tot 21:00. Bestel nu voor morgen.';
const CLOSED_TOMORROW: OtherDay = {
    closed: true,
    closes: null,
    day: '2027-01-14',
    opens: null,
};

const LIVE: ShopStatus = {
    daysAhead: 7,
    leadMinutes: 30,
    now: '2027-01-13T12:00:00Z',
    orderingOn: true,
    otherDays: [],
    pickupHours: Object.values(Weekday).map((weekday) => ({
        closed: false,
        closes: '21:00',
        opens: '12:00',
        weekday,
    })),
    reopensAt: null,
    shopHours: [],
    slotMinutes: 15,
};

function textAt(moment: string, changes: Partial<ShopStatus> = {}): string {
    const status = { ...LIVE, ...changes };
    const now = openingAt(
        { days: status.pickupHours, otherDays: status.otherDays },
        new Date(moment),
        translatorIn(Locale.Dutch, 'opening'),
    );
    return openingWithHint(
        now,
        status,
        new Date(moment),
        translatorIn(Locale.Dutch, 'opening'),
        shopWordsIn(Locale.Dutch),
    ).replace(FIXED_SPACE, ' ');
}

describe('openingWithHint', () => {
    it.each([
        ['18:59', '2027-01-13T17:59:00Z', 'Nu open tot 21:00'],
        ['19:00', '2027-01-13T18:00:00Z', FOR_TODAY],
        ['20:14', '2027-01-13T19:14:00Z', FOR_TODAY],
        ['20:15', '2027-01-13T19:15:00Z', FOR_TOMORROW],
        ['21:00', '2027-01-13T20:00:00Z', FOR_TOMORROW],
    ])('follows the live values at %s', (_time, moment, text) => {
        expect(textAt(moment)).toBe(text);
    });

    it('counts with the hours of a day with other hours', () => {
        const otherDays = [
            {
                closed: false,
                closes: '18:00',
                day: '2027-01-13',
                opens: '14:00',
            },
        ];
        expect(textAt('2027-01-13T14:59:00Z', { otherDays })).toBe(
            'Nu open tot 18:00',
        );
        expect(textAt('2027-01-13T15:00:00Z', { otherDays })).toBe(
            'Nu open tot 18:00. Vandaag afhalen? Bestel dan voor 17:15.',
        );
        expect(textAt('2027-01-13T16:15:00Z', { otherDays })).toBe(
            FOR_TOMORROW,
        );
    });

    it('ends with the last time that fits before closing', () => {
        const otherDays = [
            {
                closed: false,
                closes: '20:40',
                day: '2027-01-13',
                opens: '12:00',
            },
        ];
        expect(textAt('2027-01-13T18:44:00Z', { otherDays })).toBe(
            'Nu open tot 20:40. Vandaag afhalen? Bestel dan voor 19:45.',
        );
        expect(textAt('2027-01-13T18:45:00Z', { otherDays })).toBe(
            FOR_TOMORROW,
        );
    });

    it('does not name a tomorrow that cannot be ordered for', () => {
        const closed = { otherDays: [CLOSED_TOMORROW] };
        expect(textAt('2027-01-13T19:15:00Z', closed)).toBe(
            'Nu open tot 21:00',
        );
        expect(textAt('2027-01-13T20:00:00Z', closed)).toBe('Nu gesloten');
        expect(textAt('2027-01-13T19:15:00Z', { daysAhead: 1 })).toBe(
            'Nu open tot 21:00',
        );
    });

    it('gives no hint on a closed day', () => {
        const otherDays = [{ ...CLOSED_TOMORROW, day: '2027-01-13' }];
        expect(textAt('2027-01-13T18:30:00Z', { otherDays })).toBe(
            'Vandaag gesloten',
        );
    });

    it('keeps the time of the shop when the clock changes', () => {
        expect(textAt('2027-03-27T18:00:00Z')).toBe(FOR_TODAY);
        expect(textAt('2027-03-28T16:59:00Z')).toBe('Nu open tot 21:00');
        expect(textAt('2027-03-28T17:00:00Z')).toBe(FOR_TODAY);
        expect(textAt('2027-10-30T17:00:00Z')).toBe(FOR_TODAY);
        expect(textAt('2027-10-31T17:59:00Z')).toBe('Nu open tot 21:00');
        expect(textAt('2027-10-31T18:00:00Z')).toBe(FOR_TODAY);
    });

    it('says when ordering is off', () => {
        expect(textAt('2027-01-13T18:30:00Z', { orderingOn: false })).toBe(
            'Nu open tot 21:00. Online bestellen staat op dit moment uit.',
        );
        expect(
            textAt('2027-01-13T18:30:00Z', {
                orderingOn: false,
                reopensAt: '2027-01-14T11:00:00Z',
            }),
        ).toBe(
            'Nu open tot 21:00. Online bestellen staat op dit moment uit. Je kunt weer bestellen vanaf donderdag 14 januari om 12:00.',
        );
    });
});

describe('pickupWindowText', () => {
    it('names the days of the setting', () => {
        expect(pickupWindowText(LIVE, WORDS)).toContain('tot 7 dagen vooruit.');
        expect(pickupWindowText({ ...LIVE, daysAhead: 1 }, WORDS)).toContain(
            'tot 1 dag vooruit.',
        );
    });
});

describe('whether the shop takes orders', () => {
    const OFF = { orderingOn: false, reopensAt: '2027-01-13T16:00:00Z' };

    it('is worked out with the clock of the browser', () => {
        expect(isOrderingOn(OFF, new Date('2027-01-13T15:59:59Z'))).toBe(false);
        expect(isOrderingOn(OFF, new Date('2027-01-13T16:00:00Z'))).toBe(true);
    });

    it('is what the page says before the browser works, or without an end', () => {
        expect(isOrderingOn(OFF, null)).toBe(false);
        expect(isOrderingOn({ ...OFF, reopensAt: null }, new Date())).toBe(
            false,
        );
        expect(isOrderingOn({ ...OFF, orderingOn: true }, null)).toBe(true);
    });
});
