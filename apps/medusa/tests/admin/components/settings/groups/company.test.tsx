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

const FILLED = {
    address: { city: 'Voorbeeldstad', street: 'Voorbeeldstraat 1' },
    legalName: 'Voorbeeld B.V.',
};

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('the company', () => {
    it('warns as long as the VAT number is empty', async () => {
        await showGroup(SettingGroup.Company, { content: FILLED });
        expect(screen.getByText('notices.company.vatMissing')).toBeTruthy();
        expect(
            screen.queryByText('notices.company.legalNameMissing'),
        ).toBeNull();
        fill('fields.company.vat.label', 'NL000000000B00');
        expect(screen.queryByText('notices.company.vatMissing')).toBeNull();
    });

    it('saves another phone number alone', async () => {
        await showGroup(SettingGroup.Company, { content: FILLED });
        fill('fields.company.phone.label', '020 000 1234');
        expect(await savedBody()).toMatchObject({
            content: { phone: '020 000 1234' },
            keys: {},
        });
    });

    it.each([
        ['kvk', '123'],
        ['vat', 'NL1'],
        ['phone', '12'],
        ['email', 'no-address'],
    ])('refuses a wrong %s', async (field, value) => {
        await showGroup(SettingGroup.Company, { content: FILLED });
        fill(`fields.company.${field}.label`, value);
        await expectRefused();
    });
});
