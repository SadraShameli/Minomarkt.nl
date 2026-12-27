import { createHash } from 'node:crypto';

import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import type { Line, Section } from '@minomarkt/emails/chat/markup';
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
import {
    HistoryKind,
    OrderState,
} from '@minomarkt/shared/values/order';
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
} from './card-lines';
import {
    type Screen,
    type ScreenButton,
    type ScreenMessage,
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

export function isFinished({
    endedAt,
    state,
}: Pick<OrderForStaff, 'endedAt' | 'state'>): boolean {
    return (
        endedAt !== null ||
        state === OrderState.PickedUp ||
        state === OrderState.Cancelled
    );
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

function finishedSections(order: OrderForStaff): Section[] {
    return [
        { lines: timingLines(order) },
        {
            lines: [
                `${Sign.Money} ${amountText(order.amounts.total.netCents)}`,
                ...refundedLines(order),
                ...attentionLines(order),
            ],
        },
        {
            foldsOut: true,
            heading: 'Bestelde gerechten',
            lines: dishLines(order, false),
        },
    ];
}

function heldLine(heldUntil: string): Line {
    return `De afhaaltijd is vastgehouden tot ${shortMomentText(heldUntil)}.`;
}

function openSections(order: OrderForStaff): Section[] {
    const notes: Line[] = customerNoteLines(order);
    const held = order.heldUntil;
    return [
        {
            lines: [
                ...timingLines(order),
                ...(held !== null && UNPAID_STATES.includes(order.state)
                    ? [heldLine(held)]
                    : []),
            ],
        },
        { lines: [...attentionLines(order), ...shopNoteLines(order)] },
        {
            heading: 'Bestelde gerechten',
            lines: [...allergenLines(order), ...dishLines(order, true)],
        },
        ...(notes.length === 0
            ? []
            : [{ heading: 'Opmerking van de klant', lines: notes }]),
        {
            lines: [
                contactLine(order),
                ...languageLines(order),
                ...noMessagesLines(order),
                moneyLine(order),
            ],
        },
        {
            foldsOut: true,
            heading: 'Meer bestelgegevens',
            lines: extraLines(order),
        },
    ];
}

export function cardOf(order: OrderForStaff, now: Date): Screen {
    return {
        isPrivate: false,
        isProtected: true,
        rows: rowsOfCard(order, now),
        sections: isFinished(order)
            ? finishedSections(order)
            : openSections(order),
        sign: STATE_SIGNS[order.state],
        title: `Bestelling #${order.number} · ${ORDER_STATE_NAMES[order.state]}`,
    };
}

export function orderScreen(
    order: OrderForStaff,
    now: Date,
    list: ScreenButton | null = null,
): Screen {
    const card = cardOf(order, now);
    const activity = activityLines({
        history: isFinished(order)
            ? order.history.filter(({ kind }) => kind !== HistoryKind.Note)
            : order.history,
    });
    return {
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
    return toMessage(cardOf(order, now));
}
