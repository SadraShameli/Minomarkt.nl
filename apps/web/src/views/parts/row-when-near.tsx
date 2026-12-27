'use client';

import { useInView } from 'motion/react';
import { Children, useRef } from 'react';

import type { MovingRowProps } from '~/components/page/moving-row';
import { onDemand, useLatePart } from '~/lib/on-demand';
import { cn } from '~/lib/utils';

type RowProps = Pick<
    MovingRowProps,
    | 'buttonsClassName'
    | 'cardClassName'
    | 'children'
    | 'className'
    | 'heading'
    | 'label'
    | 'names'
    | 'trackClassName'
>;

const ONE_SCREEN_AHEAD = '100% 0px';

const movingRow = onDemand(
    async () => (await import('~/components/page/moving-row')).MovingRow,
);

function StillRow({
    cardClassName,
    children,
    className,
    heading,
    label,
    trackClassName,
}: RowProps) {
    return (
        <div
            aria-label={label}
            className={cn('relative', className)}
            role="region"
        >
            <div className="flex min-h-size-44-52 items-center low:min-h-[46px]">
                {heading}
            </div>
            <div
                className="-mx-gutter no-scrollbar overflow-auto px-gutter"
                data-slot="carousel-content"
            >
                <ul
                    aria-label={label}
                    className={cn(
                        'mt-5 flex gap-3 desktop:mt-6 desktop:gap-5 short:mt-4',
                        trackClassName,
                    )}
                >
                    {Children.map(children, (content) => (
                        <li
                            className={cn('min-w-0 flex-none', cardClassName)}
                            data-slot="carousel-item"
                        >
                            {content}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export function RowWhenNear(props: RowProps) {
    const place = useRef<HTMLDivElement>(null);
    const isNear = useInView(place, { margin: ONE_SCREEN_AHEAD, once: true });
    const MovingRow = useLatePart(movingRow, isNear);
    const Row = isNear && MovingRow !== null ? MovingRow : StillRow;

    return (
        <div ref={place}>
            <Row {...props} />
        </div>
    );
}
