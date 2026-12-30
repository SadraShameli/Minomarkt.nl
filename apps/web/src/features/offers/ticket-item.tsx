'use client';

import type { ReactNode } from 'react';

import { PLAIN_CARD } from '~/components/page/plain-card';
import { CarouselItem } from '~/components/ui/carousel';

export function TicketItem({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className: string;
}) {
    return (
        <CarouselItem {...PLAIN_CARD} className={className} render={<li />}>
            {children}
        </CarouselItem>
    );
}
