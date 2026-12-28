import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import type { AccountTexts } from '~/features/account/account-texts';
import { type OrderAround, orderState, OrderTone } from '~/features/order';
import { readOrderWords } from '~/features/order/order-words';

const MOST_PHOTOS = 3;

const UNPAID_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
]);

const FOLLOWED_STATES: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    ...TO_BE_PICKED_UP,
]);

export function isInHand({ state }: Pick<OrderView, 'state'>): boolean {
    return TO_BE_PICKED_UP.includes(state);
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
    if (UNPAID_STATES.has(state) && possible.pay.possible) {
        return OrderStepToTake.Pay;
    }
    if (FOLLOWED_STATES.has(state)) {
        return OrderStepToTake.Follow;
    }
    return possible.again.possible
        ? OrderStepToTake.Again
        : OrderStepToTake.Look;
}

export async function aroundCustomer({
    company,
    messages,
    points,
}: SiteSettings): Promise<OrderAround> {
    return {
        ...(await readOrderWords()),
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
    return [...photos].slice(0, MOST_PHOTOS).map(([, photo]) => photo);
}

export function piecesText(
    t: AccountTexts,
    { lines }: Pick<OrderView, 'lines'>,
): string {
    return t('orders.products', {
        count: lines.reduce((sum, line) => sum + line.pieces, 0),
    });
}
