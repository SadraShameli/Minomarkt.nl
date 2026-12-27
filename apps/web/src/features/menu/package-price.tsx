import { lowestPackagePrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import type { Package } from '@minomarkt/shared/shapes/catalogue';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Badge } from '~/components/ui/badge';
import { cn } from '~/lib/utils';

type PricedPackage = Pick<
    Package,
    'dishesCents' | 'priceCents' | 'requiredCents' | 'savingCents'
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
    const t = useTranslations('common.package');
    const locale = useLocale();

    return offered.savingCents > 0 ? (
        <Badge
            className={cn('px-space-14-16', className)}
            size="lg"
            variant="tint"
        >
            {icon}
            {t('saving', {
                amount: amountText(offered.savingCents, { locale }),
            })}
        </Badge>
    ) : null;
}

export function PackagePrice({ className, offered }: PackagePriceProps) {
    const t = useTranslations('common.price');
    const locale = useLocale();
    const price = lowestPackagePrice(offered);
    if (price === null) {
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
                {amountText(price.nowCents, { locale })}
            </span>
            {offered.savingCents > 0 && (
                <del className="text-[length:var(--price-compare,16px)] leading-[1.25] font-semibold">
                    <span className="sr-only">{t('was')} </span>
                    {amountText(price.wasCents, { locale })}
                </del>
            )}
        </p>
    );
}
