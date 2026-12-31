import { messages } from '@minomarkt/emails/messages/index';
import { samples } from '@minomarkt/emails/samples/index';
import { writtenMail } from '@minomarkt/emails/tests/written';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

const RECEIPT =
    'https://example.test/afrekenen/bestelling-ontvangen/1042/bon/?code=voorbeeld';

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
        expect(text).toContain('Uitgiftedatum');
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

    it('says that a receipt is about the difference after a change', async () => {
        const kind = MessageKind.ReceiptPartRefunded;
        const { subject } = await writtenMail(kind, 'Na een wijziging');
        const text = await textOf(kind, 'Na een wijziging');
        expect(subject).toBe(
            'Bon van het verschil dat je terugkrijgt van Voorbeeldwinkel, bestelling nr. 1042',
        );
        expect(text).toContain('Je krijgt het verschil terug: bestelling 1042');
        expect(text).toMatch(/Verschil dat je terugkrijgt:\s+€7,50/);
        expect(text).toMatch(/Eerder terugbetaald:\s+-€5,00/);
        expect(text).not.toContain('gedeeltelijk');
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
