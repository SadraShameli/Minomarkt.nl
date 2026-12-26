import { createHash } from 'node:crypto';

import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import type { Line, Section } from '@minomarkt/emails/chat/markup';
import {
    shortMomentText,
    Sign,
    STATE_SIGNS,
} from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { momentOf } from '@minomarkt/shared/dates';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import {
    HistoryKind,
    OrderState,
    RefundState,
} from '@minomarkt/shared/values/order';
import { ORDER_STEPS } from '@minomarkt/shared/values/order-steps';

import { HOME_BUTTON } from './answer.ts';
import {
    activityLines,
    allergenLines,
    attentionLines,
    contactLine,
    customerNoteLines,
    dishLines,
    extraLines,
    moneyLine,
    shopNoteLines,
    timingLines,
} from './card-lines.ts';
import {
    type Screen,
    type ScreenButton,
    type ScreenMessage,
    toMessage,
} from './screen.ts';

export const TRY_CANCEL_AGAIN = 'again';

const FORGOTTEN = 'forgotten';
const FORWARD: readonly OrderState[] = [
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];
const BEFORE_RECEIVED: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

const STEP_TEXTS: Readonly<Partial<Record<OrderState, string>>> = {
    [OrderState.Preparing]: 'Voorbereiden',
    [OrderState.Ready]: 'Klaar voor afhalen',
    [OrderState.PickedUp]: 'Opgehaald',
};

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

function stepButton(
    { number, state }: OrderForStaff,
    to: OrderState,
    text: string,
    style?: 'success',
): ScreenButton {
    return {
        data: writeButton({
            code: ActionCode.OrderStep,
            kind: ButtonKind.Action,
            subject: `${number}.${state}.${to}`,
        }),
        ...(style ? { style } : {}),
        text,
    };
}

function nextStep(order: OrderForStaff): ScreenButton[] {
    const to = FORWARD.find((state) =>
        ORDER_STEPS[order.state].includes(state),
    );
    if (to === undefined) {
        return [];
    }
    const text =
        order.state === OrderState.NotPickedUp
            ? 'Toch opgehaald'
            : (STEP_TEXTS[to] ?? ORDER_STATE_NAMES[to]);
    return [stepButton(order, to, `${STATE_SIGNS[to]} ${text}`, 'success')];
}

function delay({ number, pickup, state }: OrderForStaff): ScreenButton[] {
    const isInTheKitchen =
        state === OrderState.Received || state === OrderState.Preparing;
    if (!isInTheKitchen || pickup === null) {
        return [];
    }
    const start = momentOf(pickup.day, pickup.start).getTime() / 1000;
    return [
        {
            data: writeButton({
                code: ActionCode.OrderDelay,
                kind: ButtonKind.Action,
                subject: `${number}.${start}`,
            }),
            text: `${Sign.Delay} 15 min later`,
        },
    ];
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
    const main = BEFORE_RECEIVED.includes(order.state)
        ? []
        : [...nextStep(order), ...cancelAgain(order)];
    return [
        main,
        [...delay(order), ...notPickedUp(order, now), ...more(order)],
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

function refundedCents({ refunds }: OrderForStaff): number {
    return refunds
        .filter(({ state }) => state === RefundState.Done)
        .reduce((total, { amountCents }) => total + amountCents, 0);
}

function finishedSections(order: OrderForStaff): Section[] {
    const refunded = refundedCents(order);
    return [
        { lines: timingLines(order) },
        {
            lines: [
                `${Sign.Money} ${amountText(order.amounts.total.netCents)}`,
                ...(refunded > 0
                    ? [`${Sign.Money} ${amountText(refunded)} terugbetaald`]
                    : []),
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
                ...(held !== null && BEFORE_RECEIVED.includes(order.state)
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
        { lines: [contactLine(order), moneyLine(order)] },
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
    back: ScreenButton = HOME_BUTTON,
): Screen {
    const card = cardOf(order, now);
    const activity = activityLines({
        history: isFinished(order)
            ? order.history.filter(({ kind }) => kind !== HistoryKind.Note)
            : order.history,
    });
    return {
        ...card,
        back: [back],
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

export function forgottenCard({
    amounts,
    number,
    state,
}: Pick<OrderForStaff, 'amounts' | 'number' | 'state'>): Screen {
    return {
        isPrivate: false,
        isProtected: true,
        sections: [
            {
                lines: [
                    `${Sign.Money} ${amountText(amounts.total.netCents)}`,
                ],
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

export function messageOfCard(
    order: OrderForStaff,
    now: Date,
): ScreenMessage {
    return toMessage(cardOf(order, now));
}
