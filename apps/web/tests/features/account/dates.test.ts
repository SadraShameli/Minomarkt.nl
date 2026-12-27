import { expect, it } from 'vitest';

import { pickupDayText, shortDateText } from '~/features/account/dates';

it('writes days the Dutch way, in the time of the shop', () => {
    expect(shortDateText('2027-01-08T23:30:00.000Z')).toBe('9 jan 2027');
});

it('names today and spells out another day', () => {
    expect(pickupDayText('2027-01-09', '2027-01-09')).toBe('Vandaag');
    expect(pickupDayText('2027-01-09', '2027-01-08')).toBe(
        'Zaterdag 9 januari',
    );
});
