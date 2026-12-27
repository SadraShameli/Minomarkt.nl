import { amountText } from '@minomarkt/shared/amounts';
import type { Package } from '@minomarkt/shared/shapes/catalogue';
import type { ReactNode } from 'react';

import { Badge } from '~/components/ui/badge';
import { cn } from '~/lib/utils';

type PricedPackage = Pick<
    Package,
    'dishesCents' | 'priceCents' | 'savingCents'
>;

interface PackagePriceProps {
    readonly className?: string;
    readonly offered: PricedPackage;
}

interface PackageSavingProps extends PackagePriceProps {
    readonly icon?: ReactNode;
}

export function PackageSaving({
    className,
    icon,
    offered,
}: PackageSavingProps) {
    return offered.savingCents > 0 ? (
        <Badge
            className={cn('px-space-14-16', className)}
            size="lg"
            variant="tint"
        >
            {icon}
            Je bespaart {amountText(offered.savingCents)}
        </Badge>
    ) : null;
}

export function PackagePrice({ className, offered }: PackagePriceProps) {
    const { dishesCents, priceCents, savingCents } = offered;
    if (priceCents === null) {
        return null;
    }

    return (
        <p
            className={cn(
                'flex flex-wrap items-center gap-x-space-11-12 gap-y-1 tabular-nums desktop:gap-x-3.5',
                className,
            )}
        >
            <span className="text-[length:var(--price-size,calc(34px*var(--title-scale)))] leading-none font-extrabold tracking-[-0.02em]">
                {amountText(priceCents)}
            </span>
            {savingCents > 0 && dishesCents !== null && (
                <del className="text-[length:var(--price-compare,16px)] leading-[1.25] font-semibold">
                    <span className="sr-only">Oorspronkelijke prijs: </span>
                    {amountText(dishesCents)}
                </del>
            )}
        </p>
    );
}
