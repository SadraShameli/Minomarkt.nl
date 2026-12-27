'use client';

import { Badge } from '~/components/ui/badge';

import { useCart } from './cart-provider';

export function CartCount() {
    const { count } = useCart();

    if (count === 0) {
        return null;
    }

    return (
        <Badge className="absolute top-0.5 left-5.5 z-1 h-[max(var(--spacing-size-20-22),1.35em)] min-w-size-20-22 justify-center bg-primary-700 px-1.5 text-[14px] leading-none font-bold text-white tabular-nums desktop:left-7">
            <span aria-hidden>{count}</span>
            <span className="sr-only">
                {`${count} ${count === 1 ? 'product' : 'producten'}`}
            </span>
        </Badge>
    );
}
