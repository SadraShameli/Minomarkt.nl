'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { PickupDay, PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { readTimes } from './actions';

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

export function useFreshTimes(first: PickupForCart) {
    const [pickup, setPickup] = useState(first);
    const reading = useRef<Promise<void> | null>(null);

    async function read(): Promise<void> {
        try {
            const answer = await readTimes();
            if (!isProblem(answer)) {
                setPickup(answer);
            }
        } catch (error) {
            reportError(error);
        } finally {
            reading.current = null;
        }
    }

    function readAgain(): Promise<void> {
        reading.current ??= read();
        return reading.current;
    }

    const readWhenSeen = useEffectEvent(() => {
        if (document.visibilityState === 'visible') {
            void readAgain();
        }
    });

    useEffect(() => {
        const follow = () => readWhenSeen();
        const showAgain = ({ persisted }: PageTransitionEvent) => {
            if (persisted) {
                readWhenSeen();
            }
        };
        const timer = window.setInterval(follow, FRESH_MS);
        document.addEventListener('visibilitychange', follow);
        window.addEventListener('pageshow', showAgain);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', follow);
            window.removeEventListener('pageshow', showAgain);
        };
    }, []);

    return { pickup, readAgain };
}
