import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    ask,
    expectRefused,
    fill,
    savedBody,
    showGroup,
} from './show-group.tsx';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

function choose(field: string, choice: string) {
    fireEvent.click(
        screen.getByLabelText(`fields.ordering.${field}.choices.${choice}`),
    );
}

describe('ordering', () => {
    it('never sends whether ordering is on', async () => {
        await showGroup(SettingGroup.Ordering);
        expect(
            screen.queryByLabelText('fields.ordering.enabled.label'),
        ).toBeNull();
        fill('fields.ordering.maxItems.label', '80');
        expect(await savedBody()).toEqual({
            content: { maxItems: 80 },
            keys: {},
            version: 'setver_1',
        });
    });

    it('keeps at least one way of paying', async () => {
        await showGroup(SettingGroup.Ordering, {
            content: { waysToPay: ['cash'] },
        });
        choose('waysToPay', 'cash');
        await expectRefused();
    });

    it('needs a method while paying online is on', async () => {
        await showGroup(SettingGroup.Ordering, {
            content: { payMethods: ['ideal'], waysToPay: ['online'] },
        });
        choose('payMethods', 'ideal');
        await expectRefused();
    });

    it('keeps the hour of opening in the time of the shop', async () => {
        await showGroup(SettingGroup.Ordering);
        fill('fields.ordering.reopensAt.label', '2030-01-09T12:00');
        expect(await savedBody()).toMatchObject({
            content: { reopensAt: '2030-01-09T11:00:00.000Z' },
        });
    });

    it.each([
        ['maxPerDish', '101'],
        ['cartDaysAccount', '1'],
        ['maxWeightKg', '0'],
        ['lowStockAt', '-1'],
    ])('refuses %s of %s', async (field, value) => {
        await showGroup(SettingGroup.Ordering);
        fill(`fields.ordering.${field}.label`, value);
        await expectRefused();
    });
});
