'use client';

import { lowestPackagePrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import { useLocale, useTranslations } from 'next-intl';

import { PageBar } from '~/components/frame/page-bar';
import { OrderPageLink } from '~/components/page/order-page-link';
import type { PackageToOrder } from '~/features/dish/package-choices';
import {
    CartLinkAbove,
    CartLinkBar,
    OrderButton,
    type pricedPackage,
    usePackageNow,
    useVisitor,
} from '~/features/menu';

interface PackageOrderProps {
    readonly className?: string;
    readonly isShort?: boolean;
    readonly offered: PackageToOrder;
}

export function PackageOrder({
    className,
    isShort,
    offered: shown,
}: PackageOrderProps) {
    const t = useTranslations('common');
    const offered = usePackageNow(shown);
    const { mayOrder } = useVisitor();

    return mayOrder && offered.priceCents !== null ? (
        <OrderButton className={className} offered={offered}>
            {isShort && !offered.needsChoices ? t('package.add') : undefined}
        </OrderButton>
    ) : (
        <OrderPageLink className={className} variant="dark">
            {t('allDishes')}
        </OrderPageLink>
    );
}

export function PackageBar({
    name,
    offered,
    priced,
}: {
    readonly name: string;
    readonly offered: PackageToOrder;
    readonly priced: ReturnType<typeof pricedPackage>;
}) {
    const locale = useLocale();
    const price = lowestPackagePrice(usePackageNow(priced));

    return (
        <>
            <PageBar
                aria-label={name}
                className="items-center gap-3.5 ps-space-18-22 desktop:hidden"
            >
                <CartLinkAbove />
                {price !== null && (
                    <span className="text-22-24 font-extrabold tabular-nums">
                        {amountText(price.nowCents, { locale })}
                    </span>
                )}
                <PackageOrder
                    className="h-size-44-52 px-space-25-30 text-16-18"
                    isShort
                    offered={offered}
                />
            </PageBar>
            <CartLinkBar className="max-desktop:hidden" />
        </>
    );
}
