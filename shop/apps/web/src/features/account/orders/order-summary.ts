import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { OrderState } from '@minomarkt/shared/values/order';

import {
    type OrderAround,
    orderState,
    OrderTone,
} from '~/features/order';

const MOST_PHOTOS = 3;

const UNPAID_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

const STATES_IN_HAND: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

const FOLLOWED_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    ...STATES_IN_HAND,
];

export function isInHand({ state }: Pick<OrderView, 'state'>): boolean {
    return STATES_IN_HAND.includes(state);
}

export const OrderStepToTake = {
    Again: 'again',
    Follow: 'follow',
    Look: 'look',
    Pay: 'pay',
} as const;

export type OrderStepToTake =
    (typeof OrderStepToTake)[keyof typeof OrderStepToTake];

export function stepToTake({ possible, state }: OrderView): OrderStepToTake {
    if (UNPAID_STATES.includes(state) && possible.pay.possible) {
        return OrderStepToTake.Pay;
    }
    if (FOLLOWED_STATES.includes(state)) {
        return OrderStepToTake.Follow;
    }
    return possible.again.possible
        ? OrderStepToTake.Again
        : OrderStepToTake.Look;
}

export function aroundCustomer({
    company,
    messages,
    points,
}: SiteSettings): OrderAround {
    return {
        isSignedIn: true,
        phone: company.phone,
        pointsAreOn: points.enabled,
        ways: messages,
    };
}

export function stateLabel(order: OrderView, around: OrderAround): string {
    const { steps, title, tone } = orderState(order, around);
    const current = steps.find(({ isCurrent }) => isCurrent);
    return tone === OrderTone.Dark ? (current?.label ?? title) : title;
}

export function photosOf({ lines }: Pick<OrderView, 'lines'>): Photo[] {
    const photos = new Map(
        lines.flatMap(({ photo }) =>
            photo === null ? [] : [[photo.id, photo] as const],
        ),
    );
    return [...photos.values()].slice(0, MOST_PHOTOS);
}

export function piecesText({ lines }: Pick<OrderView, 'lines'>): string {
    const pieces = lines.reduce((sum, line) => sum + line.pieces, 0);
    return pieces === 1 ? '1 product' : `${pieces} producten`;
}
