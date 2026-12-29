'use client';

import { useInView } from 'motion/react';
import { Children, useRef, useState } from 'react';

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

const movingRow = onDemand(() => import('~/components/page/moving-row'));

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
                className="relative -mx-gutter -mb-1.5 no-scrollbar scroll-px-gutter overflow-auto px-gutter pb-1.5"
                data-slot="carousel-content"
                onFocus={({ target }) =>
                    target.scrollIntoView({
                        block: 'nearest',
                        inline: 'nearest',
                    })
                }
            >
                <ul
                    aria-label={label}
                    className={cn(
                        "mt-5 flex gap-3 after:w-px after:flex-none after:content-[''] desktop:mt-6 desktop:gap-5 short:mt-4",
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
    const loaded = useLatePart(movingRow, isNear);
    const [hasFocus, setHasFocus] = useState(false);
    const [mayMove, setMayMove] = useState(false);
    if (!mayMove && isNear && loaded && !hasFocus) {
        setMayMove(true);
    }

    return (
        <div
            onBlur={({ currentTarget, relatedTarget }) =>
                setHasFocus(currentTarget.contains(relatedTarget))
            }
            onFocus={() => setHasFocus(true)}
            ref={place}
        >
            {mayMove && loaded ? (
                <loaded.MovingRow {...props} />
            ) : (
                <StillRow {...props} />
            )}
        </div>
    );
}
