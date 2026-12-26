import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, expectRefused, fill, press, showGroup } from './show-group.tsx';

const DAY = {
    closed: false,
    closes: '21:00',
    day: 'monday',
    opens: '12:00',
};
const PICKUP = { days: [DAY], isPickup: true, name: 'Afhalen' };
const CLOSES = 'fields.hours.groups.days.closes.label';

function show(...groups: object[]) {
    return showGroup(SettingGroup.Hours, { content: { groups } });
}

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('the opening hours', () => {
    it('need exactly one group for pickup', async () => {
        await show(PICKUP);
        fireEvent.click(
            screen.getByLabelText('fields.hours.groups.isPickup.label'),
        );
        await expectRefused();
    });

    it('refuse a closing time before the opening', async () => {
        await show(PICKUP);
        fill(CLOSES, '11:00');
        await expectRefused();
    });

    it('show the orders outside the new hours before saving', async () => {
        await show(PICKUP);
        fill(CLOSES, '19:00');
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.NeedsConfirmation,
                    values: {
                        code: 'invented-code',
                        expiresAt: '2030-01-09T12:00:00.000Z',
                        lines: ['Bestelling #102 valt erbuiten.'],
                        orders: null,
                    },
                },
                { status: 409 },
            ),
        );
        press('form.save');
        expect(
            await screen.findByText('Bestelling #102 valt erbuiten.'),
        ).toBeTruthy();
    });
});
