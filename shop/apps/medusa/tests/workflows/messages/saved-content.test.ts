import { expect, it, vi } from 'vitest';

import {
    openContent,
    sealContent,
} from '../../../src/workflows/messages/saved-content.ts';
import { pretendEnvironment } from './pretend-settings.ts';

vi.mock('../../../src/environment.ts', () => ({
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
        mayBeSent: false,
        shop,
        sms: { phone: '+31600000000' },
    });
});
