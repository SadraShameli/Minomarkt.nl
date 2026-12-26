import { describe, expect, it } from 'vitest';

import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import type { ShopDetails } from '../../src/define.ts';
import { ALERT_MAILS, ALERT_VALUES } from '../../src/lib/alerts.ts';
import { messages } from '../../src/messages/index.ts';
import { MESSAGES } from '../../src/registry.ts';
import { samples } from '../../src/samples/index.ts';
import { alertSamples } from '../../src/samples/shop.ts';

const shop: ShopDetails = {
    name: 'Voorbeeldwinkel',
    logoUrl: null,
    phone: '+31200000000',
    email: 'winkel@example.test',
    kvk: '00000000',
    address: {
        street: 'Voorbeeldstraat 1',
        postcode: '1234 AB',
        city: 'Voorbeeldstad',
    },
    siteUrl: 'https://example.test',
    dashboardUrl: 'https://dashboard.example.test',
};

const kinds = Object.values(MessageKind).filter(
    (kind) => kind !== MessageKind.StaffLog,
);
const start = MessagesSettings.parse({}).kinds;

const everySample = messages.flatMap((message) =>
    (samples[message.kind] ?? []).map(({ name, values }) => ({
        kind: message.kind,
        message,
        name,
        values,
    })),
);

describe('the list of messages', () => {
    it('holds every kind of mail and SMS once', () => {
        expect(messages.map(({ kind }) => kind).toSorted()).toEqual(
            kinds.toSorted(),
        );
    });

    it.each(kinds)('%s starts as the settings say and has a sample', (kind) => {
        expect(MESSAGES.find(kind).startsOn).toBe(start[kind]);
        expect(samples[kind]?.length).toBeGreaterThan(0);
    });
});

describe('invented data', () => {
    it.each(everySample)(
        '$kind, $name: is plain JSON and stays the same',
        ({ message, values }) => {
            const once = message.values.parse(values);
            const saved: unknown = JSON.parse(JSON.stringify(once));
            expect(saved).toEqual(once);
            expect(message.values.parse(saved)).toEqual(once);
        },
    );

    it.each(everySample)('$kind, $name: can be written', (sample) => {
        const written = sample.message.write(sample.values, shop);
        const text =
            sample.message.channel === MessageChannel.Sms
                ? written
                : JSON.stringify(written);
        expect(text).not.toMatch(/undefined|null null|NaN/);
    });
});

describe('alerts', () => {
    it.each(Object.values(AlertKind))(
        '%s: the mail takes the values of the alert',
        (alert) => {
            const mail = ALERT_MAILS[alert];
            for (const { values } of alertSamples[alert]) {
                expect(ALERT_VALUES[alert].safeParse(values).success).toBe(true);
                if (mail !== null) {
                    const { success } =
                        MESSAGES.find(mail).values.safeParse(values);
                    expect(success).toBe(true);
                }
            }
        },
    );
});
