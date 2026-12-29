import type { MailOrSmsKind, ShopDetails } from '@minomarkt/emails/define';
import { countParts, MOST_PARTS } from '@minomarkt/emails/lib/sms-text';
import { MESSAGES } from '@minomarkt/emails/registry';
import { samples } from '@minomarkt/emails/samples/index';
import { shop as example } from '@minomarkt/emails/tests/shop';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

const shop: ShopDetails = { ...example, name: 'Mino Grill & Pizza' };

const LONG_LINK =
    '/afrekenen/bestelling-ontvangen/104200/?code=order_voorbeeldvoorbeeldvoorbeeld';

function write(kind: MailOrSmsKind, change: object = {}, index = 0): string {
    const message = MESSAGES.find(kind);
    if (message.channel !== MessageChannel.Sms) {
        throw new Error(`${kind} is not an SMS`);
    }
    return message.write(
        { ...(samples[kind]?.[index]?.values as object), ...change },
        shop,
    );
}

const NAMED = [
    MessageKind.OrderReadySms,
    MessageKind.OrderDelayedSms,
    MessageKind.OrderCancelledSms,
] as const;

describe('counting parts', () => {
    it.each([
        ['a'.repeat(160), 1],
        ['a'.repeat(161), 2],
        ['a'.repeat(306), 2],
        ['a'.repeat(307), 3],
        ['€'.repeat(80), 1],
        ['€'.repeat(81), 2],
        ['ш'.repeat(70), 1],
        ['ш'.repeat(71), 2],
    ])('%s', (text, parts) => {
        expect(countParts(text)).toBe(parts);
    });
});

describe('the text about a delay', () => {
    const present = (state: OrderState, pickupStartsAt: Date | null) => ({
        now: new Date('2027-01-09T16:30:00.000Z'),
        order: { pickupStartsAt, state },
    });
    const later = new Date('2027-01-09T17:15:00.000Z');

    it.each([
        ['with the present time', '18:15', OrderState.Preparing, later, true],
        ['with an earlier time', '18:00', OrderState.Preparing, later, false],
        ['of an ended order', '18:15', OrderState.PickedUp, later, false],
        ['without a pickup time', '18:15', OrderState.Received, null, false],
    ])('%s', (_name, start, state, startsAt, isUseful) => {
        expect(
            MESSAGES.find(MessageKind.OrderDelayedSms).isStillUseful(
                { name: 'Noor', number: '1042', start },
                present(state, startsAt),
            ),
        ).toBe(isUseful);
    });
});

describe('the SMS texts', () => {
    it.each(NAMED)('%s fits one part with an ordinary name', (kind) => {
        expect(countParts(write(kind))).toBe(1);
    });

    it('fits the text of an unpaid order and a late payment in one', () => {
        expect(countParts(write(MessageKind.OrderCancelledSms, {}, 1))).toBe(1);
        expect(countParts(write(MessageKind.OrderConfirmedSms, {}, 1))).toBe(1);
    });

    it.each([...NAMED, MessageKind.OrderConfirmedSms])(
        '%s never needs more than three parts',
        (kind) => {
            for (const name of [
                'n'.repeat(40),
                'ë'.repeat(200),
                'Шш'.repeat(20),
            ]) {
                const change = { address: LONG_LINK, name };
                expect(countParts(write(kind, change))).toBeLessThanOrEqual(
                    MOST_PARTS,
                );
            }
        },
    );

    it('writes letters outside the simple set without their marks', () => {
        const text = write(MessageKind.OrderReadySms, { name: 'Zoë' });
        expect(text).toMatch(/^Hallo Zoe!/);
        expect(countParts(text)).toBe(1);
    });

    it('greets without a name that has only other letters', () => {
        expect(write(MessageKind.OrderReadySms, { name: 'Шура' })).toMatch(
            /^Hallo! /,
        );
    });

    it('has the link to the order in the confirmation', () => {
        const text = write(MessageKind.OrderConfirmedSms);
        expect(text).toContain('Afhalen: zaterdag 9 januari om 18:00.');
        expect(text).toContain(
            'https://example.test/afrekenen/bestelling-ontvangen/1042/?code=voorbeeld',
        );
    });

    it.each(['a', 'ш', '😀'])(
        'shortens a note of the longest size made of %s and says so',
        (letter) => {
            const note = letter.repeat(LONGEST_NOTE).slice(0, LONGEST_NOTE);
            const text = write(MessageKind.OrderNoteSms, { note });
            expect(countParts(text)).toBeLessThanOrEqual(MOST_PARTS);
            expect(text).toMatch(/\.\.\. Bel ons voor de rest: \+31200000000$/);
        },
    );

    it('sends a short note as it is', () => {
        expect(write(MessageKind.OrderNoteSms)).toBe(
            'Bericht van Mino Grill & Pizza over bestelling 1042: We maken je pizza zonder ui.',
        );
    });
});
