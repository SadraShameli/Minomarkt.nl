'use client';

import { useEffect, useState } from 'react';

import { cn } from '~/lib/utils';

import {
    openingAt,
    type OpeningDays,
    type OpeningNow,
    openingOfDay,
} from './opening-text';

const MINUTE_MS = 60_000;

interface Props extends OpeningDays {
    readonly className?: string;
    readonly describe?: (now: OpeningNow) => string;
    readonly label?: string;
    readonly now: string;
}

export function useClock(): Date | null {
    const [moment, setMoment] = useState<Date | null>(null);

    useEffect(() => {
        const follow = () => setMoment(new Date());
        follow();
        const timer = window.setInterval(follow, MINUTE_MS);
        document.addEventListener('visibilitychange', follow);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', follow);
        };
    }, []);

    return moment;
}

export function OpeningText({
    days,
    describe = ({ text }) => text,
    now,
    otherDays,
}: Omit<Props, 'className' | 'label'>) {
    const moment = useClock();
    const hours = { days, otherDays };
    return moment
        ? describe(openingAt(hours, moment))
        : openingOfDay(hours, new Date(now));
}

export function OpeningStatus({
    className,
    days,
    describe = ({ text }) => text,
    label = 'Eten afhalen',
    now,
    otherDays,
}: Props) {
    const moment = useClock();
    if (days.length === 0) {
        return null;
    }
    const hours = { days, otherDays };
    const opening = moment && openingAt(hours, moment);

    return (
        <p
            className={cn(
                'relative flex flex-wrap gap-x-2 pl-[calc(14px+var(--spacing-space-12))] text-[clamp(14px,3.75vw,16px)] leading-[1.25] font-bold before:absolute before:top-[calc(0.625em-7px)] before:left-0 before:size-3.5 before:rounded-pill before:border-3 before:border-current desktop:text-[18px]',
                opening?.isOpen && 'before:bg-current',
                className,
            )}
        >
            <span>{label}:</span>
            <span>
                {opening
                    ? describe(opening)
                    : openingOfDay(hours, new Date(now))}
            </span>
        </p>
    );
}
