import {
    dearerSides,
    type MenuItem,
    sizesOf,
} from '~/features/menu-designs/menu/menu-item';
import { word } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

import { PriceText } from './items';

interface PriceBadgeProps {
    readonly className?: string;
    readonly hasName?: boolean;
    readonly item: MenuItem;
}

function labelOf(item: MenuItem, hasName: boolean): string {
    const isLowest = sizesOf(item).length > 1 || dearerSides(item).length > 0;
    const label = [
        hasName ? item.title : '',
        isLowest ? word('price_from') : '',
    ]
        .filter((part) => part !== '')
        .join(' ');
    return label.charAt(0).toLocaleUpperCase('nl') + label.slice(1);
}

export function PriceBadge({
    className,
    hasName = false,
    item,
}: PriceBadgeProps) {
    const label = labelOf(item, hasName);
    const [cheapest] = sizesOf(item);

    return (
        <span
            className={cn(
                'flex size-[calc(220*var(--kit-unit))] -rotate-8 flex-col items-center justify-center rounded-[50%] bg-kit-accent text-center leading-none text-white shadow-[0_0_0_calc(6*var(--kit-unit))_var(--kit-ground)]',
                className,
            )}
        >
            {label !== '' && (
                <span className="max-w-[calc(160*var(--kit-unit))] text-[length:max(var(--kit-letter-min),calc(22*var(--kit-unit)))] leading-[1.15] font-bold">
                    {label}
                </span>
            )}
            <span className="mt-[calc(6*var(--kit-unit))] text-[length:max(var(--kit-letter-min),calc(50*var(--kit-unit)))] font-bold tracking-[-0.02em]">
                {cheapest?.price ?? <PriceText price={item.price} />}
            </span>
        </span>
    );
}
