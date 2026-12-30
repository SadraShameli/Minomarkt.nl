import { CHAT_MESSAGES, MESSAGES } from '@minomarkt/emails';
import { bold, italic, type Line } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { fromPerson, pickupText } from '@minomarkt/emails/lib/dutch';
import { PAY_METHOD_NAMES, SOURCE_NAMES } from '@minomarkt/emails/lib/names';
import {
    attentionText,
    cancellationText,
    PAYMENT_TEXTS,
    REFUND_TEXTS,
    historyText as textOfEntry,
} from '@minomarkt/emails/lib/order-texts';
import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { foreignLanguageName, shortMomentText } from '@minomarkt/shared/format';
import type {
    HistoryEntry,
    OrderForStaff,
} from '@minomarkt/shared/shapes/order';
import { HistoryKind, WayToPay } from '@minomarkt/shared/values/order';

import { shorten } from './screen';

const LONGEST_NOTE = 300;
const SHOWN_ACTIVITY = 3;
const BETWEEN = ' · ';

function join(...parts: readonly (string | null)[]): string {
    return parts.filter(Boolean).join(BETWEEN);
}

export function timingLines({
    pickup,
    placedAt,
}: Pick<OrderForStaff, 'pickup' | 'placedAt'>): Line[] {
    return [
        [
            `${Sign.Time} `,
            bold(
                pickup === null
                    ? 'Geen afhaaltijd bekend'
                    : `Afhalen op ${pickupText(pickup)}`,
            ),
        ],
        `Besteld op ${shortMomentText(placedAt)}`,
    ];
}

export function dishLines(
    { lines }: Pick<OrderForStaff, 'lines'>,
): Line[] {
    const packages = new Set<string>();
    return lines.flatMap((line): Line[] => {
        const { choices, name, pieces, refundedPieces } = line;
        const back =
            refundedPieces > 0 ? ` (${refundedPieces} terugbetaald)` : '';
        const answers = choices.map(choiceText).join(', ');
        const part = line.package;
        const heading: Line[] = [];
        if (part && !packages.has(part.key)) {
            packages.add(part.key);
            heading.push([bold(part.name)]);
        }
        return [
            ...heading,
            [
                bold(`${pieces}×`),
                ` ${name}${back} · ${amountText(line.pieceCents)} per stuk`,
            ],
            ...(answers !== ''
                ? [[' '.repeat(4), italic(answers)]]
                : []),
        ];
    });
}

export function allergenLines({
    allergensToAvoid,
}: Pick<OrderForStaff, 'allergensToAvoid'>): Line[] {
    const names = allergensToAvoid.map(({ name }) =>
        name.toLocaleLowerCase('nl'),
    );
    return names.length === 0
        ? []
        : [[`${Sign.Warning} `, bold(`Vermijdt: ${names.join(', ')}`)]];
}

export function customerNoteLines({
    notes,
}: Pick<OrderForStaff, 'notes'>): Line[] {
    return notes
        .filter(({ fromCustomer, text }) => fromCustomer && text !== '')
        .map(({ text }) => [
            `${Sign.Note} `,
            bold(fromPerson(text)),
        ]);
}

export function shopNoteLines({ notes }: Pick<OrderForStaff, 'notes'>): Line[] {
    return notes
        .filter(({ fromCustomer, text }) => !fromCustomer && text !== '')
        .map(({ text }) => `${Sign.Note} Winkel: ${fromPerson(text)}`);
}

export function moneyLine({
    amounts,
    method,
    paidCents,
    toCollectCents,
    way,
}: Pick<
    OrderForStaff,
    'amounts' | 'method' | 'paidCents' | 'toCollectCents' | 'way'
>): Line {
    const total = `${Sign.Money} ${amountText(amounts.total.netCents)}${BETWEEN}`;
    if (toCollectCents > 0) {
        return [
            total,
            bold(
                paidCents > 0
                    ? `De klant betaalt nog ${amountText(toCollectCents)} bij het afhalen`
                    : 'De klant betaalt bij het afhalen',
            ),
        ];
    }
    if (paidCents === 0) {
        return [total, 'Nog niet betaald'];
    }
    const name =
        method === null
            ? way === WayToPay.Cash
                ? 'contant'
                : 'online'
            : PAY_METHOD_NAMES[method];
    return [total, `Betaald via ${name}`];
}

export function contactLine({
    contact: { email, firstName, lastName, phone },
}: Pick<OrderForStaff, 'contact'>): Line {
    return join(
        fromPerson(`${firstName} ${lastName}`.trim()),
        phone || 'Geen telefoonnummer',
        email || 'Geen e-mailadres',
    );
}

export function languageLines({
    language,
}: Pick<OrderForStaff, 'language'>): Line[] {
    const name = foreignLanguageName(language);
    return name === null ? [] : [`Taal klant: ${name}`];
}

export function noMessagesLines({
    messagesBy,
}: Pick<OrderForStaff, 'messagesBy'>): Line[] {
    return messagesBy === null
        ? [
              `${Sign.Warning} De klant krijgt geen berichten. Bel zelf als de bestelling later klaar is of niet doorgaat.`,
          ]
        : [];
}

export function extraLines({
    collector,
    method,
    origin,
    way,
}: Pick<OrderForStaff, 'collector' | 'method' | 'origin' | 'way'>): Line[] {
    const name =
        method === null
            ? way === WayToPay.Cash
                ? PAY_METHOD_NAMES[WayToPay.Cash]
                : 'Online'
            : PAY_METHOD_NAMES[method];
    return [
        ...(collector === null
            ? []
            : [
                  `Afhaler: ${join(fromPerson(collector.name), collector.phone)}`,
              ]),
        `Betaalmethode: ${name}`,
        join(
            `Besteld via ${SOURCE_NAMES[origin.source]}`,
            fromPerson(origin.detail),
        ),
    ];
}

export function transactionLines(order: OrderForStaff): Line[] {
    return [
        ...order.payments.map((payment) =>
            join(
                PAYMENT_TEXTS[payment.state],
                payment.method ? PAY_METHOD_NAMES[payment.method] : 'Mollie',
                amountText(payment.amountCents),
                shortMomentText(payment.startedAt),
                payment.mollieNumber,
            ),
        ),
        ...order.refunds.map((refund) =>
            join(
                REFUND_TEXTS[refund.state],
                amountText(refund.amountCents),
                shortMomentText(refund.at),
                fromPerson(refund.reason),
            ),
        ),
        ...order.amounts.coupons.map(({ code, cents }) =>
            join(code, amountText(-cents)),
        ),
        ...order.removedDishes.map(({ name }) => `Verwijderd: ${name}`),
    ];
}

export function attentionLines(order: OrderForStaff): Line[] {
    const reason = cancellationText(order);
    const warnings = order.attention.flatMap((attention) => {
        const text = attentionText(attention, order);
        return text === null ? [] : [[`${Sign.Warning} `, bold(text)]];
    });
    return reason ? [fromPerson(reason), ...warnings] : warnings;
}

function messageName(
    entry: Extract<HistoryEntry, { kind: typeof HistoryKind.Message }>,
): string {
    const all = [...MESSAGES.entries, ...CHAT_MESSAGES.entries];
    return all.find(({ kind }) => kind === entry.message)?.label ?? 'Bericht';
}

export function historyText(entry: HistoryEntry): string {
    switch (entry.kind) {
        case HistoryKind.Message: {
            return `Bericht: ${messageName(entry)}`;
        }
        case HistoryKind.Note: {
            return fromPerson(shorten(entry.text, LONGEST_NOTE));
        }
        case HistoryKind.Action:
        case HistoryKind.Change:
        case HistoryKind.Chargeback:
        case HistoryKind.Coupon:
        case HistoryKind.Move:
        case HistoryKind.Payment:
        case HistoryKind.Points:
        case HistoryKind.Print:
        case HistoryKind.Refund:
        case HistoryKind.State: {
            return textOfEntry(entry);
        }
    }
}

export function activityLines({
    history,
}: Pick<OrderForStaff, 'history'>): Line[] {
    return history
        .slice(0, SHOWN_ACTIVITY)
        .map((entry) =>
            join(
                shortMomentText(entry.at),
                historyText(entry),
                entry.person?.name ?? null,
            ),
        );
}
