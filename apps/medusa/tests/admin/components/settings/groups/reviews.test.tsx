import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, expectRefused, fill, savedBody, showGroup } from './show-group';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('requests for a review', () => {
    it.each([
        ['delayHours', '0'],
        ['delayHours', '168'],
        ['pauseDays', '-1'],
        ['googleUrl', 'http://reviews.example.test'],
        ['shopGoogleUrl', 'http://reviews.example.test'],
    ])('refuse %s of %s', async (field, value) => {
        await showGroup(SettingGroup.Reviews);
        fill(`fields.reviews.${field}.label`, value);
        await expectRefused();
    });

    it('stay within 7 days, also without a pause', async () => {
        await showGroup(SettingGroup.Reviews);
        fill('fields.reviews.delayHours.label', '167');
        fill('fields.reviews.pauseDays.label', '0');
        expect(await savedBody()).toMatchObject({
            content: { delayHours: 167, pauseDays: 0 },
        });
    });
});
