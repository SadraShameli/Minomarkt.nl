'use client';

import {
    dayWithoutYearText,
    shortDayMonthText,
    shortWeekdayText,
} from '@minomarkt/shared/format';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { useLocale, useTranslations } from 'next-intl';

import { FieldLegend, FieldSet } from '~/components/ui/field';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { cn } from '~/lib/utils';

export function DayTiles({
    chosen,
    days,
    onChoose,
}: {
    readonly chosen: Day | null;
    readonly days: readonly Day[];
    readonly onChoose: (day: Day) => void;
}) {
    const t = useTranslations('checkout.pickup');
    const locale = useLocale();

    return (
        <FieldSet className="mb-space-16-20">
            <FieldLegend id="afhaaldag" variant="label">
                {t('day')} <span aria-hidden>*</span>
            </FieldLegend>
            <RadioGroup
                aria-labelledby="afhaaldag"
                aria-required
                className={cn(
                    'gap-2',
                    days.length === 1
                        ? 'grid-cols-[minmax(0,var(--spacing-size-138-160))]'
                        : 'grid-cols-4 desktop:grid-cols-[repeat(auto-fit,minmax(56px,1fr))] large-text:grid-cols-2',
                )}
                onValueChange={(day: Day | null) => {
                    if (day !== null) {
                        onChoose(day);
                    }
                }}
                value={chosen}
            >
                {days.map((day) => (
                    <label
                        className="relative grid min-h-14 cursor-pointer content-center justify-items-center rounded-corner-17-20 bg-primary-100 px-0.5 py-1 leading-[1.2] transition-[background-color,color] hover:bg-primary-200 has-focus-visible:field-focus has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:hover:bg-primary-950 desktop:min-h-19"
                        key={day}
                    >
                        <RadioGroupItem
                            aria-label={dayWithoutYearText(day, locale)}
                            className="absolute size-px opacity-0"
                            value={day}
                        />
                        <span aria-hidden>{shortWeekdayText(day, locale)}</span>
                        <strong
                            aria-hidden
                            className="text-center text-[16px] font-extrabold desktop:text-[20px] [@media(min-width:1001px)_and_(max-width:1180px)]:text-[17px]"
                        >
                            {shortDayMonthText(day, locale)}
                        </strong>
                    </label>
                ))}
            </RadioGroup>
        </FieldSet>
    );
}
