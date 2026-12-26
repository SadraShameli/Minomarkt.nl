'use client';

import { dayOf } from '@minomarkt/shared/dates';
import type { DayHours } from '@minomarkt/shared/shapes/pickup';
import type { ComponentProps } from 'react';

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';

import { useClock } from './opening-status';
import { hoursRows, weekdayOf } from './opening-text';

const PICKUP = 'Eten afhalen';
const SHOP = 'Winkel en pakketpunt';

interface Props extends Pick<ComponentProps<typeof Table>, 'variant'> {
    readonly now: string;
    readonly pickupHours: readonly DayHours[];
    readonly shopHours: readonly DayHours[];
}

export function OpeningHours({
    now,
    pickupHours,
    shopHours,
    variant,
}: Props) {
    const moment = useClock() ?? new Date(now);
    const today = weekdayOf(dayOf(moment));
    const rows = hoursRows(pickupHours, shopHours);
    if (rows.length === 0) {
        return null;
    }

    return (
        <Table variant={variant}>
            <TableHeader>
                <TableRow>
                    <TableHead scope="col">Dag</TableHead>
                    <TableHead scope="col">{PICKUP}</TableHead>
                    <TableHead scope="col">{SHOP}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map(({ label, pickup, shop, weekdays }) => (
                    <TableRow
                        aria-current={
                            weekdays.includes(today) ? 'date' : undefined
                        }
                        key={label}
                    >
                        <TableHead scope="row">{label}</TableHead>
                        <TableCell label={PICKUP}>{pickup}</TableCell>
                        <TableCell label={SHOP}>{shop}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
