'use client';

import { OrderPageLink } from '~/components/page/order-page-link';
import { OrderButton, useVisitor } from '~/features/menu';

import type { PackageToOrder } from '../package-choices';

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
    const { mayOrder } = useVisitor();

    return mayOrder && offered.priceCents !== null ? (
        <OrderButton className={className} offered={offered}>
            {isShort && !offered.needsChoices
                ? 'In winkelmandje'
                : undefined}
        </OrderButton>
    ) : (
        <OrderPageLink className={className} variant="dark">
            Bekijk alle gerechten
        </OrderPageLink>
    );
}
