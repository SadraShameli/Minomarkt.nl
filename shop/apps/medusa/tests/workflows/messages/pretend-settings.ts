import { MessagesSettings } from '@minomarkt/shared/settings/messages';

export const KEY = 'invented-key-with-enough-characters';

export const pretendEnvironment = {
    DASHBOARD_ADDRESS: 'https://dashboard.example.test',
    PERSON_KEY: KEY,
    SETTINGS_KEY: KEY,
    SITE_ADDRESS: 'https://example.test',
};

const company = {
    address: {
        city: 'Voorbeeldstad',
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    email: 'winkel@example.test',
    kvk: '00000000',
    logo: null,
    phone: '+31200000000',
};

const telegram = {
    bots: [
        { enabled: true, id: 'kitchen', type: 'telegram' },
        { enabled: false, id: 'off', type: 'telegram' },
    ],
};

export function pretendKey(hasKey = true) {
    return hasKey
        ? { ok: true, value: 'bk_eu1_invented' }
        : { ok: false, reason: 'missing' };
}

export function pretendSettings(messages: object = {}, smsEnabled = true) {
    return {
        company,
        keys: { smsEnabled },
        messages: MessagesSettings.parse({
            shopMailbox: 'mailbox@example.test',
            ...messages,
        }),
        telegram,
    };
}
