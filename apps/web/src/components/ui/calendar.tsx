'use client';

import { directionOf, type Locale } from '@minomarkt/shared/values/locale';
import { ChevronDownIcon } from 'lucide-react';
import { useLocale } from 'next-intl';
import * as React from 'react';
import {
    type ChevronProps,
    DayPicker,
    type DayPickerLocale,
} from 'react-day-picker';
import { arMA } from 'react-day-picker/locale/ar-MA';
import { de } from 'react-day-picker/locale/de';
import { enGB } from 'react-day-picker/locale/en-GB';
import { faIR } from 'react-day-picker/locale/fa-IR';
import { nl } from 'react-day-picker/locale/nl';
import { pl } from 'react-day-picker/locale/pl';
import { tr } from 'react-day-picker/locale/tr';
import { uk } from 'react-day-picker/locale/uk';

import { cn } from '~/lib/utils';

const LOCALES: Readonly<Record<Locale, DayPickerLocale>> = {
    nl,
    en: enGB,
    de,
    tr,
    ar: arMA,
    fa: faIR,
    pl,
    uk,
};

const stepLook =
    'grid size-touch cursor-pointer place-items-center rounded-pill transition-[background-color] hover:bg-primary-100 focus-visible:outline-offset-0 aria-disabled:cursor-default aria-disabled:bg-transparent aria-disabled:text-primary-300';

function CalendarChevron({ orientation }: ChevronProps) {
    return (
        <span
            className={cn(
                '[&>svg]:size-size-18-20',
                orientation === 'left' ? 'rotate-90' : '-rotate-90',
            )}
        >
            <ChevronDownIcon />
        </span>
    );
}

function Calendar({
    className,
    classNames,
    components,
    ...props
}: React.ComponentProps<typeof DayPicker>) {
    const locale = useLocale();

    return (
        <DayPicker
            data-slot="calendar"
            dir={directionOf(locale)}
            locale={LOCALES[locale]}
            className={cn(
                'w-[min(340px,100vw-40px)] bg-white p-space-14-16 text-16-17 leading-none font-medium text-primary-950',
                className,
            )}
            classNames={{
                months: 'relative',
                nav: 'absolute inset-x-0 top-0 flex justify-between',
                button_previous: stepLook,
                button_next: stepLook,
                month_caption: 'mb-2 grid h-touch place-items-center px-touch',
                caption_label:
                    'text-18-20 font-extrabold first-letter:uppercase',
                month_grid: 'w-full table-fixed border-collapse',
                weekdays: 'h-9 text-15-16',
                weekday: 'p-0 text-center font-bold',
                day: 'group/day p-0 pb-0.5',
                day_button:
                    'mx-auto grid aspect-square w-[min(44px,100%)] cursor-pointer place-items-center rounded-pill transition-[background-color] group-data-today/day:inset-ring-2 group-data-today/day:inset-ring-primary-500 hover:bg-primary-100 focus-visible:outline-offset-0 disabled:cursor-default disabled:bg-transparent disabled:text-primary-300 group-data-selected/day:bg-primary-950 group-data-selected/day:hover:bg-primary-950 group-data-selected/day:text-white group-data-selected/day:inset-ring-0',
                hidden: 'invisible',
                ...classNames,
            }}
            components={{ Chevron: CalendarChevron, ...components }}
            {...props}
        />
    );
}

export { Calendar };
