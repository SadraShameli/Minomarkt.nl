import { messages } from '@minomarkt/emails/messages/index';
import { samples } from '@minomarkt/emails/samples/index';
import { writtenMail } from '@minomarkt/emails/tests/written';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

const RECEIPT =
    'https://example.test/afrekenen/bestelling-ontvangen/1042/bon/?key=voorbeeld';

async function textOf(kind: MessageKind, name?: string): Promise<string> {
    if (kind === MessageKind.StaffLog) {
        throw new Error('This is not a mail');
    }
    const { text } = await writtenMail(kind, name);
    return text.replaceAll('\u00A0', ' ');
}

describe('mails with a receipt', () => {
    it.each([
        [MessageKind.Receipt, 'Dit heb je bij ons gekocht:'],
        [
            MessageKind.ReceiptRefunded,
            'Je bestelling bij Voorbeeldwinkel is terugbetaald.',
        ],
        [
            MessageKind.ReceiptPartRefunded,
            'Je bestelling bij Voorbeeldwinkel is gedeeltelijk terugbetaald.',
        ],
    ])('%s links to the receipt', async (kind, words) => {
        const text = await textOf(kind);
        expect(text).toContain(words);
        expect(text).toContain(RECEIPT);
        expect(text).toContain('V-2027-0042');
    });

    it('shows the VAT of every rate', async () => {
        const text = await textOf(MessageKind.Receipt, 'Twee btw-tarieven');
        expect(text).toMatch(/Btw 9%:\s+€0,87/);
        expect(text).toMatch(/Btw 21%:\s+€3,47/);
        expect(text).toMatch(/Totaal inclusief btw:\s+€30,50/);
    });

    it('shows only what goes back on a receipt of a part', async () => {
        const text = await textOf(MessageKind.ReceiptPartRefunded);
        expect(text).toMatch(/Terugbetaald inclusief btw:\s+€11,50/);
        expect(text).not.toContain('Totaal inclusief btw');
    });

    it('has the details of the shop that stand on the receipt', async () => {
        const text = await textOf(MessageKind.Receipt);
        for (const detail of [
            'Voorbeeldwinkel',
            'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
            'KvK 00000000',
        ]) {
            expect(text).toContain(detail);
        }
    });
});

describe('mails about a withdrawal', () => {
    it('confirms the request to the customer', async () => {
        const text = await textOf(MessageKind.WithdrawalReceived);
        expect(text).toContain(
            'We hebben je verzoek om deze bestelling te herroepen ontvangen.',
        );
        expect(text).toMatch(/Aangevraagd op:\s+10 januari 2027 · 10:00/);
    });

    it('tells the shop who asks, with a button to the order', async () => {
        const text = await textOf(MessageKind.ShopWithdrawal);
        expect(text).toContain('Een klant wil een bestelling herroepen.');
        expect(text).toContain('Noor Voorbeeld');
        expect(text).toContain(
            'https://dashboard.example.test/orders/order_1042',
        );
    });
});

describe('parcels', () => {
    it('have no kind, because the shop sends none', () => {
        const kinds = messages.map(({ kind }) => kind).join(' ');
        expect(kinds).not.toMatch(/fulfil|parcel|shipment|shipping/);
    });

    it.each(
        messages.flatMap(({ channel, kind }) =>
            channel === 'email'
                ? (samples[kind] ?? []).map(({ name }) => ({ kind, name }))
                : [],
        ),
    )('$kind, $name: has no word about them', async ({ kind, name }) => {
        const { subject, text } = await writtenMail(kind, name);
        expect(`${subject} ${text}`).not.toMatch(
            /\b(?:bezorg|verzend|verzonden|zending)/i,
        );
    });
});
