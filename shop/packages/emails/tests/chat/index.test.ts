import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    AlertKind,
    ChatTopic,
    MessageKind,
    ReportKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { readButton } from '@minomarkt/emails/chat/buttons';
import { chatMessages } from '@minomarkt/emails/chat/index';
import { LONGEST_TEXT } from '@minomarkt/emails/chat/markup';
import { CHAT_MESSAGES } from '@minomarkt/emails/registry';
import { chatSamples } from '@minomarkt/emails/samples/index';
import { shop } from '../shop.ts';

const start = MessagesSettings.parse({}).chatAlerts;
const alerts = Object.values(AlertKind);

const everySample = chatMessages.flatMap((message) =>
    (chatSamples[message.kind] ?? []).map(({ name, values }) => ({
        kind: message.kind,
        message,
        name,
        values,
    })),
);

function write(kind: (typeof chatMessages)[number]['kind']): string {
    const [sample] = chatSamples[kind] ?? [];
    return CHAT_MESSAGES.find(kind).write(sample?.values, shop).text;
}

describe('the list of messages for a chat', () => {
    it('holds every alert, every report and the log, each once', () => {
        expect(chatMessages.map(({ kind }) => kind).toSorted()).toEqual(
            [
                ...alerts,
                ...Object.values(ReportKind),
                MessageKind.StaffLog,
            ].toSorted(),
        );
    });

    it.each(alerts)('%s starts as the settings say, with a sample', (kind) => {
        expect(CHAT_MESSAGES.find(kind).startsOn).toBe(start[kind]);
        expect(chatSamples[kind]?.length).toBeGreaterThan(0);
    });

    it('sends two alerts and the figures to owners alone', () => {
        const owners = chatMessages.filter(
            ({ audience }) => audience === 'owners',
        );
        expect(owners.map(({ kind }) => kind).toSorted()).toEqual([
            AlertKind.EraseFailed,
            AlertKind.FiguresDiffer,
            ReportKind.GoogleDay,
            ReportKind.GoogleMonth,
            ReportKind.GoogleWeek,
        ]);
    });

    it('protects what names a person', () => {
        const personal = chatMessages.filter(({ isProtected }) => isProtected);
        expect(personal.map(({ kind }) => kind)).toEqual(
            expect.arrayContaining([
                AlertKind.AccountNew,
                AlertKind.RequestNew,
                AlertKind.SmsFailed,
            ]),
        );
    });
});

describe('every sample', () => {
    it.each(everySample)('$kind, $name: can be sent', (sample) => {
        const { buttons, text } = sample.message.write(sample.values, shop);
        expect(text.length).toBeLessThanOrEqual(LONGEST_TEXT);
        expect(text).not.toMatch(/undefined|null|NaN|\[object|wp-admin/);
        for (const button of buttons.flat()) {
            if ('data' in button) {
                expect(readButton(button.data)).not.toBeNull();
            } else {
                expect(button.url).toMatch(/^https:\/\/dashboard\.example/);
            }
        }
    });

    it.each(everySample.filter(({ message }) => !message.isProtected))(
        '$kind, $name: names no address, phone number or customer',
        ({ message, values }) => {
            const { text } = message.write(values, shop);
            expect(text).not.toMatch(/@|\+31|Noor/);
        },
    );
});

describe('the moment', () => {
    const now = new Date('2027-01-09T16:00:00.000Z');
    const whileIt = (kind: AlertKind, state: OrderState) =>
        CHAT_MESSAGES.find(kind).isStillUseful(
            chatSamples[kind]?.[0]?.values,
            { now, order: { pickupStartsAt: now, state } },
        );

    it('passes when the order went on', () => {
        expect(whileIt(AlertKind.OrderDue, OrderState.Preparing)).toBe(true);
        expect(whileIt(AlertKind.OrderDue, OrderState.Ready)).toBe(false);
        expect(whileIt(AlertKind.OrderOverdue, OrderState.Ready)).toBe(true);
        expect(whileIt(AlertKind.OrderOverdue, OrderState.PickedUp)).toBe(
            false,
        );
    });
});

describe('the topic Log', () => {
    it('gets silent lines, only in groups', () => {
        expect(CHAT_MESSAGES.find(MessageKind.StaffLog)).toMatchObject({
            audience: 'groups',
            isSilent: true,
            topic: ChatTopic.Log,
        });
        expect(chatSamples[MessageKind.StaffLog]).toHaveLength(7);
    });

    it('says what, who and when', () => {
        expect(write(MessageKind.StaffLog)).toBe(
            '⚪ ‘Pizza Voorbeeld’ staat tot morgen uit op de website<i> · Sem Voorbeeld · 9 jan 2027 17:00</i>',
        );
    });
});
