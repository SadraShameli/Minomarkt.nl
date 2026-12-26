import iconv from 'iconv-lite';
import { z } from 'zod';

import { html, showPage, type Markup } from '../page.ts';

const WARNING = 'NIET ECHT: dit is een nep-printer';

export const Behaviour = {
    Printed: 'printed',
    Slow: 'slow',
    Silent: 'silent',
    Halfway: 'halfway',
} as const;
export type Behaviour = (typeof Behaviour)[keyof typeof Behaviour];

export const Protocol = { Ipp: 'ipp', EscPos: 'esc_pos' } as const;
export type Protocol = (typeof Protocol)[keyof typeof Protocol];

export const receiptSchema = z.object({
    id: z.int().positive(),
    at: z.iso.datetime(),
    protocol: z.enum(Protocol),
    job: z.string().nullable(),
    behaviour: z.enum(Behaviour),
    bytes: z.int(),
});
export type Receipt = Readonly<z.infer<typeof receiptSchema>>;

const BEHAVIOUR_NAMES = {
    [Behaviour.Printed]: 'Geprint',
    [Behaviour.Slow]: 'Langzaam geprint',
    [Behaviour.Silent]: 'Geen antwoord',
    [Behaviour.Halfway]: 'Halverwege gestopt',
} as const satisfies Record<Behaviour, string>;

const PROTOCOL_NAMES = {
    [Protocol.Ipp]: 'IPP',
    [Protocol.EscPos]: 'ESC/POS',
} as const satisfies Record<Protocol, string>;

const moments = new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'Europe/Amsterdam',
});

function receiptRow(receipt: Receipt): Markup {
    return html`<tr>
        <td><a href="/receipts/${receipt.id}">Bon ${receipt.id}</a></td>
        <td>${moments.format(new Date(receipt.at))}</td>
        <td>${PROTOCOL_NAMES[receipt.protocol]}</td>
        <td>${receipt.job ?? 'ESC/POS geeft geen naam mee'}</td>
        <td>${BEHAVIOUR_NAMES[receipt.behaviour]}</td>
        <td>${receipt.bytes} bytes</td>
    </tr>`;
}

export function showReceipts(
    receipts: readonly Receipt[],
    current: Behaviour,
    addresses: readonly string[],
): Response {
    return showPage(
        'Nep-printer',
        WARNING,
        html`<p>Adressen voor de printkoppeling:</p>
            <ul>
                ${addresses.map(
                    (address) => html`<li><code>${address}</code></li>`,
                )}
            </ul>
            <h2>Wat doet de printer met de volgende bon?</h2>
            <p>Nu: ${BEHAVIOUR_NAMES[current]}</p>
            <form method="post" action="/">
                ${Object.entries(BEHAVIOUR_NAMES).map(
                    ([behaviour, name]) =>
                        html`<button name="behaviour" value="${behaviour}">
                            ${name}
                        </button>`,
                )}
            </form>
            <h2>Ontvangen bonnen</h2>
            <table>
                <tr>
                    <th>Taak van de printer</th>
                    <th>Tijd</th>
                    <th>Soort</th>
                    <th>Naam van de taak</th>
                    <th>Uitkomst</th>
                    <th>Grootte</th>
                </tr>
                ${receipts.toReversed().map(receiptRow)}
            </table>`,
    );
}

export function showText(receipt: Receipt, bytes: Buffer): Response {
    const text = iconv
        .decode(bytes, 'cp858')
        .replaceAll('\x1b@', '')
        .replaceAll(/\x1bt[\s\S]/g, '')
        .replaceAll(/\x1dV[\s\S]/g, '--- afgesneden ---');
    return showPage(
        `Bon ${receipt.id}`,
        WARNING,
        html`<p>${BEHAVIOUR_NAMES[receipt.behaviour]}</p>
            <pre>${text}</pre>
            <p><a href="/">Alle bonnen</a></p>`,
    );
}
