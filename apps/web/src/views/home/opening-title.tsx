'use client';

import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitWords } from '~/components/motion/split-title';
import { useClock } from '~/components/page/opening-status';
import { openingAt, openingOfDay } from '~/components/page/opening-text';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

const LONGEST_SHORT = 20;

const TITLE = 'font-extrabold tracking-[-0.03em] text-balance';

const SHORT =
    'max-w-[5em] text-[clamp(44px,14.3vw,67px)] desktop:text-[clamp(52px,min(7.4vw,11.4svh),120px)] low:text-[min(7.4vw,10svh)] lowest:text-[min(7.4vw,9svh)] large-text:text-[min(44px,17vw)]';

const LONG =
    'max-w-[9em] text-[clamp(34px,10.4vw,50px)] [--title-fit:calc((50vw-var(--spacing-gutter)-56px)/8.8)] desktop:text-[min(clamp(44px,min(5.8vw,8.1svh),92px),var(--title-fit))] low:text-[min(5.8vw,7.4svh,var(--title-fit))] lowest:text-[min(5.8vw,6.6svh,var(--title-fit))] large-text:text-[min(34px,14.5vw)]';

function titleClass(text: string) {
    return cn(
        TITLE,
        text.length > LONGEST_SHORT ? LONG : SHORT,
        'col-start-1 row-start-1 leading-none',
    );
}

export function OpeningTitle({
    status: { now, otherDays, pickupHours },
}: {
    readonly status: ShopStatus;
}) {
    const t = useTranslations('opening');
    const moment = useClock();
    if (pickupHours.length === 0) {
        return null;
    }
    const hours = { days: pickupHours, otherDays };
    const date = new Date(now);
    const { today, tomorrow } = openingAt(hours, date, t);
    const initial = openingOfDay(hours, date, t);
    const text = moment ? openingAt(hours, moment, t).text : initial;
    const sizes = new Set([
        initial,
        today ? unbroken(t('openUntil', { closes: today.closes })) : initial,
        tomorrow
            ? unbroken(t('openTomorrow', { ...tomorrow }))
            : t('closedNow'),
    ]);

    return (
        <div className="grid grid-cols-1 items-start">
            {[...sizes].map((label) => (
                <span
                    aria-hidden="true"
                    className={cn(
                        titleClass(label),
                        'invisible before:content-[attr(data-hours)]',
                    )}
                    data-hours={label}
                    key={label}
                />
            ))}
            <Enter
                className={titleClass(text)}
                effect={EntranceEffect.Title}
                render={<h2 />}
            >
                <SplitWords>{text}</SplitWords>
            </Enter>
        </div>
    );
}
