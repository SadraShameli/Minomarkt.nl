'use client';

import type { ClockTime, Day, Id } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { PickupDay, PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';

import { useCart } from '~/features/cart';
import { queryKeys } from '~/lib/query/query-keys';

import type { CheckoutNow } from './checkout-now';

const FRESH_MS = 60_000;

type Days = readonly PickupDay[];

function isFree({ state }: PickupTime): boolean {
    return state === PickupTimeState.Free;
}

export function isStillFree(days: Days, chosen: ChosenTime): boolean {
    return days.some(
        ({ day, times }) =>
            day === chosen.day &&
            times.some(
                (time) =>
                    isFree(time) &&
                    time.start === chosen.start &&
                    time.end === chosen.end,
            ),
    );
}

export function timeAt(
    days: Days,
    day: Day,
    start: ClockTime,
): ChosenTime | null {
    const time = days
        .find((one) => one.day === day)
        ?.times.find((one) => isFree(one) && one.start === start);
    return time === undefined
        ? null
        : { day, end: time.end, start: time.start };
}

export function timeForDay(
    days: Days,
    day: Day,
    before: ChosenTime | null,
): ChosenTime | null {
    const first = days.find((one) => one.day === day)?.times.find(isFree);
    return (
        (before && timeAt(days, day, before.start)) ??
        (first ? timeAt(days, day, first.start) : null)
    );
}

export interface FreshCheckout {
    readonly closed: CheckoutNow['closed'];
    readonly pickup: PickupForCart;
}

export function useFreshCheckout(
    first: PickupForCart,
    {
        isSending,
        owner,
    }: { readonly isSending: boolean; readonly owner: Id | null },
): FreshCheckout & { readonly readAgain: () => Promise<void> } {
    const locale = useLocale();
    const { cartClient } = useCart();
    const { data, refetch } = useQuery({
        enabled: !isSending,
        networkMode: 'always',
        queryFn: async ({ signal }) => {
            const { askCheckoutNow } = await import('./ask-checkout');
            const { closed, pickup } = await cartClient.follow(() =>
                askCheckoutNow(owner, signal),
            );
            return { closed, pickup };
        },
        queryKey: queryKeys.checkout(locale),
        refetchInterval: FRESH_MS,
        refetchOnMount: false,
        staleTime: 0,
    });

    return {
        closed: data?.closed ?? null,
        pickup: data?.pickup ?? first,
        readAgain: async () => {
            await refetch();
        },
    };
}
