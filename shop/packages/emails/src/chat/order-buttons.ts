import { momentOf } from '@minomarkt/shared/dates';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { OrderState } from '@minomarkt/shared/values/order';
import { ORDER_STEPS } from '@minomarkt/shared/values/order-steps';

import { type ChatButton, ChatButtonStyle } from '../define.ts';
import { ORDER_STATE_NAMES } from '../lib/names.ts';
import { ActionCode, ButtonKind, writeButton } from './buttons.ts';
import { Sign, STATE_SIGNS } from './texts.ts';

const MILLISECONDS = 1000;

const FORWARD: readonly OrderState[] = [
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];

const STEP_TEXTS: Readonly<Partial<Record<OrderState, string>>> = {
    [OrderState.Preparing]: 'Voorbereiden',
    [OrderState.Ready]: 'Klaar voor afhalen',
    [OrderState.PickedUp]: 'Opgehaald',
};

export interface OrderInState {
    readonly number: string;
    readonly state: OrderState;
}

export interface OrderWithTime extends OrderInState {
    readonly pickup: ChosenTime | null;
}

export function stepButton(
    { number, state }: OrderInState,
    to: OrderState,
    text: string,
    style?: ChatButtonStyle,
): ChatButton {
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

export function nextStepButtons(order: OrderInState): ChatButton[] {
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
    return [
        stepButton(
            order,
            to,
            `${STATE_SIGNS[to]} ${text}`,
            ChatButtonStyle.Success,
        ),
    ];
}

export function delayButtons({
    number,
    pickup,
    state,
}: OrderWithTime): ChatButton[] {
    const isInTheKitchen =
        state === OrderState.Received || state === OrderState.Preparing;
    if (!isInTheKitchen || pickup === null) {
        return [];
    }
    const start =
        momentOf(pickup.day, pickup.start).getTime() / MILLISECONDS;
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
