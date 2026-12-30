import { expect, it, vi } from 'vitest';

import { encryptText } from '~/modules/system/settings/cipher';
import { openContent, sealContent } from '~/workflows/messages/saved-content';

import { pretendEnvironment } from './pretend-settings';

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));

const shop = {
    address: { city: 'Voorbeeldstad', postcode: '1234 AB', street: 'Straat 1' },
    dashboardUrl: 'https://dashboard.example.test',
    email: 'winkel@example.test',
    kvk: '',
    logoUrl: null,
    name: 'Voorbeeld',
    phone: '',
    siteUrl: 'https://example.test',
};

it('opens a message that has no values', () => {
    const kept = sealContent({
        shop,
        sms: { phone: '+31600000000', values: undefined },
        values: undefined,
    });
    expect(openContent(kept)).toEqual({
        checkMailLimit: false,
        language: 'nl',
        mayBeSent: false,
        shop,
        sms: { phone: '+31600000000' },
    });
});

it('is Dutch when it is from before the languages', () => {
    const old = encryptText(
        JSON.stringify({ shop, sms: null, values: { number: '1042' } }),
    );
    expect(openContent(old).language).toBe('nl');
});

it('keeps its language', () => {
    const kept = sealContent({ language: 'ar', shop, sms: null });
    expect(openContent(kept).language).toBe('ar');
});
