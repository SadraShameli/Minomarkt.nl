import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    ask,
    expectRefused,
    fill,
    savedBody,
    showGroup,
} from './show-group.tsx';

const NO_DAYS = {
    answers: {
        '/admin/shop/pickup/days': {
            days: [],
            planned: [],
            settings: PickupSettings.parse({}),
        },
    },
};

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('pickup', () => {
    it.each([
        ['slotMinutes', '7'],
        ['slotMinutes', '245'],
        ['ordersPerSlot', '51'],
        ['leadMinutes', '-1'],
        ['holdMinutes', '4'],
        ['daysAhead', '31'],
        ['daysAhead', ''],
    ])('refuses %s of "%s"', async (field, value) => {
        await showGroup(SettingGroup.Pickup, NO_DAYS);
        fill(`fields.pickup.${field}.label`, value);
        await expectRefused();
    });

    it('saves the edges', async () => {
        await showGroup(SettingGroup.Pickup, NO_DAYS);
        fill('fields.pickup.slotMinutes.label', '240');
        fill('fields.pickup.daysAhead.label', '30');
        expect(await savedBody()).toMatchObject({
            content: { daysAhead: 30, slotMinutes: 240 },
        });
    });
});
