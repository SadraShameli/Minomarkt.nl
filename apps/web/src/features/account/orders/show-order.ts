import { amountText } from '@minomarkt/shared/amounts';
import { timeOf } from '@minomarkt/shared/dates';
import { dateText } from '@minomarkt/shared/format';
import type { OrderView } from '@minomarkt/shared/shapes/order';

import type { AccountTexts } from '~/features/account/account-texts';
import { pickupDayTexts } from '~/features/account/dates';
import { orderNumberText } from '~/features/account/order-number';
import { differenceText, type OrderAround, orderState } from '~/features/order';
import { pickupClockText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';

import { OrderStepToTake } from './order-step';
import {
    isInHand,
    photosOf,
    piecesText,
    stateLabel,
    stepToTake,
} from './order-summary';
import { titleOfOrder } from './order-title-text';
import type { ShownOrder } from './shown-orders';

const LABELS = {
    [OrderStepToTake.Again]: { long: 'again', short: 'again' },
    [OrderStepToTake.Follow]: { long: 'follow', short: 'followShort' },
    [OrderStepToTake.Look]: { long: 'look', short: 'lookShort' },
    [OrderStepToTake.Pay]: { long: 'pay', short: 'pay' },
} as const satisfies Readonly<
    Record<OrderStepToTake, { readonly long: string; readonly short: string }>
>;

export function showOrder(
    t: AccountTexts,
    order: OrderView,
    around: OrderAround,
): ShownOrder {
    const { locale } = around;
    const { amounts, number, pickup, placedAt } = order;
    const numberText = orderNumberText(number, locale);
    const step = stepToTake(order);
    const { long, short } = LABELS[step];

    return {
        action: {
            long: t(`orders.actions.${long}`),
            named: t('orders.number', { number: numberText }),
            short: t(`orders.actions.${short}`),
            step,
        },
        difference: differenceText(order, around),
        isInHand: isInHand(order),
        number,
        numberText,
        photos: photosOf(order),
        pickup: pickup && {
            clock: pickupClockText(pickup, locale),
            day: pickupDayTexts(t, { day: pickup.day, locale }, unbroken),
        },
        pieces: piecesText(t, order),
        placedAt: [dateText(placedAt, locale), timeOf(new Date(placedAt))],
        state: stateLabel(order, around),
        steps: orderState(order, around).steps.map(
            ({ isCurrent, isDone, label }) => ({ isCurrent, isDone, label }),
        ),
        title: titleOfOrder(t, order, locale),
        total: amountText(amounts.total.netCents, { locale }),
    };
}
