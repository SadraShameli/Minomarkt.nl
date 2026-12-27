'use client';

import type { Day } from '@minomarkt/shared/shapes/basics';
import { format, parseISO } from 'date-fns';
import { nl } from 'date-fns/locale';

import { FieldLegend, FieldSet } from '~/components/ui/field';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { cn } from '~/lib/utils';

function dayWords(day: Day) {
    const inDutch = (pattern: string) =>
        format(parseISO(day), pattern, { locale: nl });
    return {
        date: inDutch('d MMM').replace('.', ''),
        name: inDutch('EEEE d MMMM'),
        weekday: inDutch('EEEEEE'),
    };
}

export function DayTiles({
    chosen,
    days,
    onChoose,
}: {
    readonly chosen: Day | null;
    readonly days: readonly Day[];
    readonly onChoose: (day: Day) => void;
}) {
    return (
        <FieldSet className="mb-space-16-20">
            <FieldLegend id="afhaaldag" variant="label">
                Datum <span aria-hidden>*</span>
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
                {days.map((day) => {
                    const { date, name, weekday } = dayWords(day);
                    return (
                        <label
                            className="relative grid min-h-14 cursor-pointer content-center justify-items-center rounded-corner-17-20 bg-primary-100 py-1 leading-[1.2] transition-[background-color,color] hover:bg-primary-200 has-focus-visible:field-focus has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:hover:bg-primary-950 desktop:min-h-19"
                            key={day}
                        >
                            <RadioGroupItem
                                aria-label={name}
                                className="absolute size-px opacity-0"
                                value={day}
                            />
                            <span aria-hidden>{weekday}</span>
                            <strong
                                aria-hidden
                                className="text-[16px] font-extrabold whitespace-nowrap desktop:text-[20px] [@media(min-width:1001px)_and_(max-width:1180px)]:text-[17px]"
                            >
                                {date}
                            </strong>
                        </label>
                    );
                })}
            </RadioGroup>
        </FieldSet>
    );
}
