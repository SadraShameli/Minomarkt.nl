import { timeOf } from '@minomarkt/shared/dates';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Calendar } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '~/components/ui/badge';
import type { Translator } from '~/lib/i18n/translator';
import { cn } from '~/lib/utils';

export type DishState = Pick<DishCard, 'availability' | 'preorder'>;

interface BadgeProps {
    readonly className?: string;
    readonly dish: DishState;
}

const ORDERABLE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.Available,
    DishAvailability.PreorderOpen,
]);

export function canBeOrdered({
    availability,
}: Pick<DishState, 'availability'>): boolean {
    return ORDERABLE.has(availability);
}

export function preorderTitle(
    { availability, preorder }: DishState,
    t: Translator<'common'>,
    locale: Locale,
): string | null {
    if (preorder === null) {
        return null;
    }
    const day = dayWithoutYearText(preorder.day, locale);
    switch (availability) {
        case DishAvailability.PreorderOpen: {
            return t('preorder.open', { day });
        }
        case DishAvailability.PreorderFull: {
            return t('preorder.full', { day });
        }
        case DishAvailability.PreorderClosed: {
            return t('preorder.closed');
        }
        default: {
            return null;
        }
    }
}

export function orderUntilText(
    { availability, preorder }: DishState,
    t: Translator<'common'>,
    locale: Locale,
): string | null {
    return preorder !== null && availability === DishAvailability.PreorderOpen
        ? t('preorder.until', {
              day: dayWithoutYearText(preorder.orderUntil, locale),
              time: timeOf(new Date(preorder.orderUntil)),
          })
        : null;
}

export function PreorderBadge({ className, dish }: BadgeProps) {
    const t = useTranslations('common');
    const title = preorderTitle(dish, t, useLocale());
    if (title === null) {
        return null;
    }

    return (
        <Badge
            className={cn(
                'flex w-auto items-start gap-2 rounded-corner-12-14 bg-primary-200 py-2 ps-space-8-9 pe-space-11-12 text-15-16 leading-[1.25] font-bold [&>svg]:size-size-18-20 [&>svg]:stroke-[2.4]',
                !canBeOrdered(dish) && 'bg-white',
                className,
            )}
            render={<p />}
        >
            <Calendar />
            <span className="min-w-0 wrap-anywhere">{title}</span>
        </Badge>
    );
}

export function SoldOutBadge({ className, dish }: BadgeProps) {
    const t = useTranslations('common.dish');

    return dish.availability === DishAvailability.SoldOut ? (
        <span
            className={cn('text-15-16 font-bold', className)}
            data-slot="sold-out"
        >
            {t('soldOut')}
        </span>
    ) : null;
}
