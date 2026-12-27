import type { ReactNode } from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { longestOf } from '~/features/menu-designs/menu/menu-item';
import { cn } from '~/lib/utils';

interface SizeHeaderProps {
    readonly children?: ReactNode;
    readonly columns: readonly string[];
    readonly hasLine?: boolean;
}

export function SizeHeader({
    children,
    columns,
    hasLine = false,
}: SizeHeaderProps) {
    const letters: MotionStyle = {
        '--size-letters': String(longestOf(columns)),
    };

    return (
        <div
            className={cn(
                'flex items-center justify-between pb-[calc(6*var(--kit-fit-unit))]',
                hasLine &&
                    'border-kit-line mt-[calc(6*var(--kit-fit-unit))] mb-[calc(2*var(--kit-fit-unit))] border-b',
            )}
            data-slot="sizes"
        >
            <span className="min-w-0 flex-[1_1_0%]" data-slot="sizes-start">
                {children}
            </span>
            <span className="flex gap-(--kit-price-gap)" style={letters}>
                {columns.map((size) => (
                    <span
                        className="text-kit-heading w-(--kit-price-column) text-end text-[length:min(max(var(--kit-letter-min),calc(var(--kit-size-text,calc(22*var(--kit-unit)))*var(--kit-fit,1))),calc(var(--kit-price-column)/(0.55*var(--size-letters))))] font-bold whitespace-nowrap"
                        data-slot="size"
                        key={size}
                    >
                        <bdi>{size}</bdi>
                    </span>
                ))}
            </span>
        </div>
    );
}
