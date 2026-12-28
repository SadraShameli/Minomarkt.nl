import { CHAT_MESSAGES, MESSAGES } from '@minomarkt/emails';
import { bold, italic, type Line } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { fromPerson, pickupText } from '@minomarkt/emails/lib/dutch';
import { PAY_METHOD_NAMES, SOURCE_NAMES } from '@minomarkt/emails/lib/names';
import {
    attentionText,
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

const MOST_DISHES = 25;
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
    withChoices: boolean,
): Line[] {
    const shown = lines.slice(0, MOST_DISHES).flatMap((line): Line[] => {
        const { choices, name, pieces, refundedPieces } = line;
        const back =
            refundedPieces > 0 ? ` (${refundedPieces} terugbetaald)` : '';
        const answers = choices.map(choiceText).join(', ');
        return [
            [bold(`${pieces}×`), ` ${name}${back}`],
            ...(withChoices && answers !== ''
                ? [[' '.repeat(4), italic(answers)]]
                : []),
        ];
    });
    const hidden = lines.length - MOST_DISHES;
    return hidden > 0
        ? [
              ...shown,
              [
                  italic(
                      hidden === 1
                          ? 'Bekijk het overige gerecht in het dashboard.'
                          : `Bekijk de overige ${hidden} in het dashboard.`,
                  ),
              ],
          ]
        : shown;
}

export function allergenLines({
    allergensToAvoid,
}: Pick<OrderForStaff, 'allergensToAvoid'>): Line[] {
    const names = allergensToAvoid.map(({ name }) => name.toLowerCase());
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
            bold(fromPerson(shorten(text, LONGEST_NOTE))),
        ]);
}

export function shopNoteLines({ notes }: Pick<OrderForStaff, 'notes'>): Line[] {
    return notes
        .filter(
            ({ fromCustomer, person, visibleToCustomer }) =>
                person === null && !fromCustomer && !visibleToCustomer,
        )
        .map(({ text }) => `${Sign.Note} ${text}`);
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
    contact: { firstName, lastName, phone },
}: Pick<OrderForStaff, 'contact'>): Line {
    return join(fromPerson(`${firstName} ${lastName}`.trim()), phone);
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
        `Besteld via ${SOURCE_NAMES[origin.source]}`,
    ];
}

export function attentionLines(order: OrderForStaff): Line[] {
    return order.attention.flatMap((attention) => {
        const text = attentionText(attention, order);
        return text === null ? [] : [[`${Sign.Warning} `, bold(text)]];
    });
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
