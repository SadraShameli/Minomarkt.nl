import { expect, it } from 'vitest';

import { readChoice } from '~/features/consent/choice';

const FIRST_SAVED = {
    categories: ['functional', 'statistics'],
    consentId: 'invented-choice',
    consentTimestamp: '2027-01-09T14:05:00.000Z',
    lastConsentTimestamp: '2027-01-09T14:05:00.000Z',
    revision: 1,
};

it('still knows a choice from the first day, so nobody is asked again', () => {
    const value = encodeURIComponent(JSON.stringify(FIRST_SAVED));
    expect(readChoice(`mino_cookies=${value}`)).toEqual({
        marketing: false,
        statistics: true,
    });
});
