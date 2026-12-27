'use client';

import { dayOf } from '@minomarkt/shared/dates';
import type { DayHours } from '@minomarkt/shared/shapes/pickup';
import { useLocale, useTranslations } from 'next-intl';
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

interface Props extends Pick<ComponentProps<typeof Table>, 'variant'> {
    readonly now: string;
    readonly pickupHours: readonly DayHours[];
    readonly shopHours: readonly DayHours[];
}

export function OpeningHours({ now, pickupHours, shopHours, variant }: Props) {
    const locale = useLocale();
    const t = useTranslations('common.hours');
    const pickupLabel = useTranslations('opening')('pickup');
    const shopLabel = t('shop');
    const moment = useClock() ?? new Date(now);
    const today = weekdayOf(dayOf(moment));
    const rows = hoursRows(pickupHours, shopHours, { locale, t });
    if (rows.length === 0) {
        return null;
    }

    return (
        <Table variant={variant}>
            <TableHeader>
                <TableRow>
                    <TableHead scope="col">{t('day')}</TableHead>
                    <TableHead scope="col">{pickupLabel}</TableHead>
                    <TableHead scope="col">{shopLabel}</TableHead>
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
                        <TableCell label={pickupLabel}>{pickup}</TableCell>
                        <TableCell label={shopLabel}>{shop}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
