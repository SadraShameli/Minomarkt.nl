import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    ask,
    expectRefused,
    fill,
    savedBody,
    showGroup,
} from './show-group.tsx';

const VALUE = 'fields.points.pointValueHundredths.label';
const MAXIMUM = 'fields.points.maximumValue.label';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('points', () => {
    it('say that placed orders do not change', async () => {
        await showGroup(SettingGroup.Points);
        expect(screen.getByText('notices.points.onlyNew')).toBeTruthy();
    });

    it.each([
        ['0.07', 700],
        ['0.29', 2900],
        ['1.15', 11_500],
    ])('keep a value of %s without a rounding fault', async (typed, kept) => {
        await showGroup(SettingGroup.Points);
        expect(screen.getByLabelText<HTMLInputElement>(VALUE).value).toBe(
            '0.05',
        );
        fill(VALUE, typed);
        expect(await savedBody()).toMatchObject({
            content: { pointValueHundredths: kept },
        });
    });

    it('refuse a part of a cent', async () => {
        await showGroup(SettingGroup.Points);
        fill(VALUE, '0.055');
        await expectRefused();
    });

    it('keep a fixed maximum in cents and a percentage below 100', async () => {
        await showGroup(SettingGroup.Points, {
            content: { maximumKind: 'fixed', maximumValue: 1000 },
        });
        expect(screen.getByLabelText<HTMLInputElement>(MAXIMUM).value).toBe(
            '10',
        );
        cleanup();
        await showGroup(SettingGroup.Points, {
            content: { maximumKind: 'percent', maximumValue: 50 },
        });
        fill(MAXIMUM, '101');
        await expectRefused();
    });
});
