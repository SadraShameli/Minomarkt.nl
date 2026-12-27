import { tz } from '@date-fns/tz';
import { momentOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { format, parseISO } from 'date-fns';
import { nl } from 'date-fns/locale/nl';

import { Icon, IconName } from '~/components/icons';
import { Badge } from '~/components/ui/badge';
import { cn } from '~/lib/utils';

export type DishState = Pick<DishCard, 'availability' | 'preorder'>;

interface BadgeProps {
    readonly className?: string;
    readonly dish: DishState;
}

const NOON = '12:00';
const inDutch = { in: tz(SHOP_TIME_ZONE), locale: nl };

const ORDERABLE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.Available,
    DishAvailability.PreorderOpen,
]);

export function canBeOrdered({
    availability,
}: Pick<DishState, 'availability'>): boolean {
    return ORDERABLE.has(availability);
}

export function preorderTitle({
    availability,
    preorder,
}: DishState): string | null {
    if (preorder === null) {
        return null;
    }
    const day = format(momentOf(preorder.day, NOON), 'EEEE d MMMM', inDutch);
    switch (availability) {
        case DishAvailability.PreorderOpen: {
            return `Voorbestelling voor ${day}`;
        }
        case DishAvailability.PreorderFull: {
            return `Volgeboekt voor ${day}`;
        }
        case DishAvailability.PreorderClosed: {
            return 'Voorbestellen is gesloten';
        }
        default: {
            return null;
        }
    }
}

export function orderUntilText({
    availability,
    preorder,
}: DishState): string | null {
    return preorder !== null && availability === DishAvailability.PreorderOpen
        ? `Bestel tot ${format(parseISO(preorder.orderUntil), 'EEEE d MMMM HH:mm', inDutch)}`
        : null;
}

export function PreorderBadge({ className, dish }: BadgeProps) {
    const title = preorderTitle(dish);
    if (title === null) {
        return null;
    }

    return (
        <Badge
            className={cn(
                'flex w-auto items-start gap-2 rounded-corner-12-14 bg-primary-200 py-2 pr-space-11-12 pl-space-8-9 text-15-16 leading-[1.25] font-bold [&>svg]:size-size-18-20 [&>svg]:stroke-[2.4]',
                !canBeOrdered(dish) && 'bg-white',
                className,
            )}
            render={<p />}
        >
            <Icon name={IconName.Calendar} />
            <span className="min-w-0 wrap-anywhere">{title}</span>
        </Badge>
    );
}

export function SoldOutBadge({ className, dish }: BadgeProps) {
    return dish.availability === DishAvailability.SoldOut ? (
        <span
            className={cn('text-15-16 font-bold', className)}
            data-slot="sold-out"
        >
            Uitverkocht
        </span>
    ) : null;
}
