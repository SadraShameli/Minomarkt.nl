'use client';

import { HoursTable, type HoursTableProps } from './hours-table';
import { useClock } from './opening-status';

interface Props extends Omit<HoursTableProps, 'moment'> {
    readonly now: string;
}

export function OpeningHours({ now, ...hours }: Props) {
    return <HoursTable {...hours} moment={useClock() ?? new Date(now)} />;
}
