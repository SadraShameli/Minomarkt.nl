import { createHash } from 'node:crypto';

import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import {
    type Line,
    LONGEST_TEXT,
    type Section,
    writeHtml,
    writePlain,
} from '@minomarkt/emails/chat/markup';
import {
    delayButtons,
    nextStepButtons,
    stepButton,
} from '@minomarkt/emails/chat/order-buttons';
import { Sign, STATE_SIGNS } from '@minomarkt/emails/chat/texts';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import { momentOf } from '@minomarkt/shared/dates';
import { shortMomentText } from '@minomarkt/shared/format';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { shownRefunds } from '@minomarkt/shared/shown-sums';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ORDER_STEPS,
    UNPAID_STATES,
} from '@minomarkt/shared/values/order-steps';

import { HOME_BUTTON } from './answer';
import {
    activityLines,
    allergenLines,
    attentionLines,
    contactLine,
    customerNoteLines,
    dishLines,
    extraLines,
    languageLines,
    moneyLine,
    noMessagesLines,
    shopNoteLines,
    timingLines,
    transactionLines,
} from './card-lines';
import {
    type Screen,
    type ScreenButton,
    type ScreenMessage,
    sectionsOf,
    toMessage,
} from './screen';

export const TRY_CANCEL_AGAIN = 'again';

const FORGOTTEN = 'forgotten';
const EVENT_OF_STATE: Readonly<Partial<Record<OrderState, ChatEvent>>> = {
    [OrderState.Received]: ChatEvent.Received,
    [OrderState.Preparing]: ChatEvent.Preparing,
    [OrderState.Ready]: ChatEvent.Ready,
    [OrderState.PickedUp]: ChatEvent.PickedUp,
    [OrderState.Cancelled]: ChatEvent.Cancelled,
    [OrderState.PaymentExpired]: ChatEvent.Cancelled,
};

export function eventOf(state: OrderState): ChatEvent | null {
    return EVENT_OF_STATE[state] ?? null;
}

function notPickedUp(order: OrderForStaff, now: Date): ScreenButton[] {
    const { pickup, state } = order;
    if (!ORDER_STEPS[state].includes(OrderState.NotPickedUp)) {
        return [];
    }
    const isTooEarly =
        pickup !== null && now < momentOf(pickup.day, pickup.end);
    return [
        stepButton(
            order,
            OrderState.NotPickedUp,
            `${Sign.NotPickedUp} Niet opgehaald${
                isTooEarly ? ` · na ${pickup.end}` : ''
            }`,
        ),
    ];
}

function cancelAgain({ number, state }: OrderForStaff): ScreenButton[] {
    return state === OrderState.CancelRequested
        ? [
              {
                  data: writeButton({
                      code: ActionCode.OrderCancel,
                      kind: ButtonKind.Action,
                      subject: `${number}.${TRY_CANCEL_AGAIN}`,
                  }),
                  text: `${Sign.Refresh} Annuleren opnieuw proberen`,
              },
          ]
        : [];
}

function more({ number, state }: OrderForStaff): ScreenButton[] {
    return state === OrderState.Cancelled
        ? []
        : [
              {
                  data: writeButton({
                      code: ScreenCode.OrderMore,
                      kind: ButtonKind.Screen,
                      subject: number,
                  }),
                  text: `${Sign.More} Meer opties`,
              },
          ];
}

function rowsOfCard(order: OrderForStaff, now: Date): ScreenButton[][] {
    const main = UNPAID_STATES.includes(order.state)
        ? []
        : [...nextStepButtons(order), ...cancelAgain(order)];
    return [
        main,
        [...delayButtons(order), ...notPickedUp(order, now), ...more(order)],
    ].filter((row) => row.length > 0);
}

function refundedLines({ amounts, refunds }: OrderForStaff): Line[] {
    const { differenceBackCents, differenceOnItsWayCents, refundedCents } =
        shownRefunds(refunds);
    const left = amounts.total.netCents - refundedCents;
    return [
        refundedCents > 0
            ? [
                  `${amountText(refundedCents)} terugbetaald`,
                  `${amountText(left)} blijft over`,
              ].join(', ')
            : null,
        differenceBackCents > 0
            ? `${amountText(differenceBackCents)} terugbetaald na een wijziging`
            : null,
        differenceOnItsWayCents > 0
            ? `${amountText(differenceOnItsWayCents)} onderweg naar de klant na een wijziging`
            : null,
    ].flatMap((text) => (text === null ? [] : [`${Sign.Money} ${text}`]));
}

function heldLine(heldUntil: string): Line {
    return `De afhaaltijd is vastgehouden tot ${shortMomentText(heldUntil)}.`;
}

function orderSections(order: OrderForStaff): Section[] {
    const notes: Line[] = customerNoteLines(order);
    const held = order.heldUntil;
    const details = transactionLines(order);
    return [
        {
            lines: [
                ...timingLines(order),
                ...(held !== null && UNPAID_STATES.includes(order.state)
                    ? [heldLine(held)]
                    : []),
            ],
        },
        {
            lines: [
                contactLine(order),
                ...languageLines(order),
                ...extraLines(order),
                moneyLine(order),
                ...refundedLines(order),
                ...attentionLines(order),
                ...noMessagesLines(order),
            ],
        },
        { lines: shopNoteLines(order) },
        {
            heading: 'Bestelde gerechten',
            lines: [...allergenLines(order), ...dishLines(order)],
        },
        ...(notes.length === 0
            ? []
            : [{ heading: 'Opmerking van de klant', lines: notes }]),
        ...(details.length === 0
            ? []
            : [
                  {
                      foldsOut: true,
                      heading: 'Meer bestelgegevens',
                      lines: details,
                  },
              ]),
    ];
}

const PAGE_LENGTH = LONGEST_TEXT - 120;

function pagedOrder(
    screen: Screen,
    subject: string,
    wanted: number,
): Screen {
    const text = writePlain(screen.sections);
    if (text.length <= PAGE_LENGTH) {
        return screen;
    }
    const parts: string[] = [];
    let part = '';
    for (const sign of text) {
        if (part.length + sign.length > PAGE_LENGTH) {
            parts.push(part);
            part = '';
        }
        part += sign;
    }
    parts.push(part);
    const page = Math.max(1, Math.min(parts.length, wanted));
    return {
        ...screen,
        pages: { code: ScreenCode.Order, page, subject, total: parts.length },
        sections: [{ lines: [parts[page - 1] ?? ''] }],
    };
}

export function orderAlertText(order: OrderForStaff, text: string): string {
    const sections = sectionsOf(cardOf(order, new Date()));
    const room = LONGEST_TEXT - text.length - 2;
    if (writePlain(sections).length <= room) {
        return [text, writeHtml(sections)].join('\n\n');
    }
    const more = 'Alle gegevens staan bij de bestelling.';
    if (room < more.length + 20) {
        return text;
    }
    const summary = writeHtml(sections, room - more.length - 2);
    return [text, summary, more].join('\n\n');
}

export function cardOf(order: OrderForStaff, now: Date): Screen {
    return {
        isPrivate: false,
        isProtected: true,
        rows: rowsOfCard(order, now),
        sections: orderSections(order),
        sign: STATE_SIGNS[order.state],
        title: `Bestelling #${order.number} · ${ORDER_STATE_NAMES[order.state]}`,
    };
}

export function orderScreen(
    order: OrderForStaff,
    now: Date,
    list: ScreenButton | null = null,
    page = 1,
): Screen {
    const card = cardOf(order, now);
    const activity = activityLines(order);
    const screen: Screen = {
        ...card,
        back: [...(list === null ? [] : [list]), HOME_BUTTON],
        isPrivate: true,
        sections: [
            ...card.sections,
            ...(activity.length === 0
                ? []
                : [
                      {
                          foldsOut: true,
                          heading: 'Recente activiteit',
                          lines: activity,
                      },
                  ]),
        ],
    };
    return pagedOrder(screen, order.number, page);
}

export interface ForgottenOrder extends Pick<
    OrderForStaff,
    'number' | 'state'
> {
    readonly totalCents: number;
}

export function forgottenCard({
    number,
    state,
    totalCents,
}: ForgottenOrder): Screen {
    return {
        isPrivate: false,
        isProtected: true,
        sections: [
            {
                lines: [`${Sign.Money} ${amountText(totalCents)}`],
            },
        ],
        sign: STATE_SIGNS[state],
        title: `Bestelling #${number} · ${ORDER_STATE_NAMES[state]}`,
    };
}

export interface CardMark {
    readonly mark: string;
    readonly state: string;
}

export function markOf(
    state: OrderState,
    { content }: ScreenMessage,
): CardMark {
    const mark = createHash('sha256')
        .update(JSON.stringify([content.text, content.reply_markup ?? null]))
        .digest('hex');
    return { mark, state };
}

export function writeMark({ mark, state }: CardMark): string {
    return `${state}:${mark}`;
}

export function readMark(fingerprint: string | null): CardMark | null {
    const [state, mark] = fingerprint?.split(':') ?? [];
    return state && mark ? { mark, state } : null;
}

export const FORGOTTEN_MARK = writeMark({ mark: FORGOTTEN, state: FORGOTTEN });

export function messageOfCard(order: OrderForStaff, now: Date): ScreenMessage {
    return toMessage(pagedOrder(cardOf(order, now), order.number, 1));
}
