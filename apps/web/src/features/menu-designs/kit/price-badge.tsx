import { useTranslations } from 'next-intl';

import {
    dearerSides,
    type MenuItem,
    sizesOf,
} from '~/features/menu-designs/menu/menu-item';
import type { Translator } from '~/lib/i18n/translator';
import { cn } from '~/lib/utils';

import { PriceText } from './items';

interface PriceBadgeProps {
    readonly className?: string;
    readonly hasName?: boolean;
    readonly item: MenuItem;
}

function labelOf(
    item: MenuItem,
    hasName: boolean,
    t: Translator<'menuSheets.price'>,
): string {
    const isLowest = sizesOf(item).length > 1 || dearerSides(item).length > 0;
    if (!isLowest) {
        return hasName ? item.title : '';
    }
    return hasName ? t('fromOf', { dish: item.title }) : t('from');
}

export function PriceBadge({
    className,
    hasName = false,
    item,
}: PriceBadgeProps) {
    const t = useTranslations('menuSheets.price');
    const label = labelOf(item, hasName, t);
    const hasSizes = sizesOf(item).length > 0;

    return (
        <span
            className={cn(
                'bg-kit-accent flex size-[calc(220*var(--kit-unit))] rotate-[calc(-8deg*var(--forward))] flex-col items-center justify-center rounded-[50%] text-center leading-none text-white shadow-[0_0_0_calc(6*var(--kit-unit))_var(--kit-ground)]',
                className,
            )}
        >
            {label !== '' && (
                <span className="max-w-[calc(160*var(--kit-unit))] text-[length:max(var(--kit-letter-min),calc(22*var(--kit-unit)))] leading-[1.15] font-bold wrap-break-word">
                    {label}
                </span>
            )}
            <span className="mt-[calc(6*var(--kit-unit))] text-[length:max(var(--kit-letter-min),calc(50*var(--kit-unit)))] font-bold tracking-[-0.02em]">
                {hasSizes ? item.price.now : <PriceText price={item.price} />}
            </span>
        </span>
    );
}
