import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, expectRefused, fill, press, showGroup } from './show-group.tsx';

const CONNECTION = {
    hasClient: true,
    permissions: {
        analytics: 'works',
        business_profile: 'missing',
        merchant_center: 'works',
        search_console: 'works',
    },
    returnAddress: 'https://dashboard.example.test/back',
};

function answerConnection() {
    const answer = ask.getMockImplementation();
    ask.mockImplementation(async (address: string, init?: RequestInit) =>
        address === '/admin/shop/google/connect'
            ? Response.json(CONNECTION)
            : answer?.(address, init),
    );
}

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('Google', () => {
    it('shows each permission apart, and the return address', async () => {
        const shown = showGroup(SettingGroup.Google);
        answerConnection();
        await shown;
        expect(await screen.findAllByText('states.works')).toHaveLength(3);
        expect(screen.getAllByText('states.missing')).toHaveLength(1);
        expect(screen.getByText(CONNECTION.returnAddress)).toBeTruthy();
    });

    it('says that the menu needs its own permission', async () => {
        await showGroup(SettingGroup.Google, {
            content: { accountId: '1', locationId: '2', menuEnabled: false },
        });
        fireEvent.click(
            screen.getByLabelText('fields.google.menuEnabled.label'),
        );
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.DetailsMissing,
                    values: {
                        fields: [{ fault: 'required', field: 'permissions' }],
                    },
                },
                { status: 400 },
            ),
        );
        press('form.save');
        expect(
            await screen.findByText('notices.google.permission'),
        ).toBeTruthy();
    });

    it.each([
        ['accountId', 'abc'],
        ['tagManagerId', 'G-1'],
        ['measurementId', 'GTM-1'],
        ['searchConsoleSite', 'example.test'],
        ['merchantAccountId', 'one'],
    ])('refuses %s of %s', async (field, value) => {
        await showGroup(SettingGroup.Google);
        fill(`fields.google.${field}.label`, value);
        await expectRefused();
    });
});
