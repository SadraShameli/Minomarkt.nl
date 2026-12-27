'use client';

import { useTranslations } from 'next-intl';

import { OrderPageLink } from '~/components/page/order-page-link';
import type { PackageToOrder } from '~/features/dish/package-choices';
import { OrderButton, useVisitor } from '~/features/menu';

interface PackageOrderProps {
    readonly className?: string;
    readonly isShort?: boolean;
    readonly offered: PackageToOrder;
}

export function PackageOrder({
    className,
    isShort,
    offered,
}: PackageOrderProps) {
    const t = useTranslations('common');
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
