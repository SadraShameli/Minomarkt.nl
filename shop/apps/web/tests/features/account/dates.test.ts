import { expect, it } from 'vitest';

import {
    longDateText,
    pickupDayText,
    pickupTimeText,
    shortDateText,
} from '~/features/account/dates';

it('writes days the Dutch way, in the time of the shop', () => {
    expect(longDateText('2027-01-08T23:30:00.000Z')).toBe('9 januari 2027');
    expect(shortDateText('2027-01-09T12:00:00.000Z')).toBe('9 jan 2027');
});

it('names today and spells out another day', () => {
    expect(pickupDayText('2027-01-09', '2027-01-09')).toBe('Vandaag');
    expect(pickupDayText('2027-01-09', '2027-01-08')).toBe(
        'Zaterdag 9 januari',
    );
});

it('joins the time of a pickup', () => {
    expect(
        pickupTimeText({ day: '2027-01-09', end: '18:45', start: '18:30' }),
    ).toBe('18:30–18:45');
});
