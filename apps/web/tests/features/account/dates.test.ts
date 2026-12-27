import { expect, it } from 'vitest';

import { pickupDayText } from '~/features/account/dates';

it('names today and spells out another day', () => {
    expect(pickupDayText('2027-01-09', '2027-01-09')).toBe('Vandaag');
    expect(pickupDayText('2027-01-09', '2027-01-08')).toBe(
        'Zaterdag 9 januari',
    );
});
