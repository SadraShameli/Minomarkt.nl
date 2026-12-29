'use client';

import { Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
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
    readonly className?: string | undefined;
    readonly describe?: (now: OpeningNow, moment: Date) => string;
    readonly hasClock?: boolean;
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

export function OpeningStatus({
    className,
    days,
    describe = ({ text }) => text,
    hasClock = false,
    label,
    now,
    otherDays,
}: Props) {
    const t = useTranslations('opening');
    const moment = useClock();
    if (days.length === 0) {
        return null;
    }
    const hours = { days, otherDays };
    const opening = moment && openingAt(hours, moment, t);
    const text = opening
        ? describe(opening, moment)
        : openingOfDay(hours, new Date(now), t);

    return hasClock ? (
        <p
            className={cn(
                'flex items-start gap-2 desktop:items-center desktop:gap-space-9-10',
                className,
            )}
        >
            <Clock className="mt-px size-4.5 flex-none desktop:mt-0 desktop:size-size-22-24" />
            <span>{text}</span>
        </p>
    ) : (
        <p
            className={cn(
                'relative flex flex-wrap gap-x-2 ps-[calc(14px+var(--spacing-space-11-12))] text-[clamp(14px,3.75vw,16px)] leading-[1.25] font-bold before:absolute before:start-0 before:top-[calc(0.625em-7px)] before:size-3.5 before:rounded-pill before:border-3 before:border-current desktop:text-[18px]',
                opening?.isOpen && 'before:bg-current',
                className,
            )}
        >
            <span>{label ?? t('pickup')}:</span>
            <span>{text}</span>
        </p>
    );
}
