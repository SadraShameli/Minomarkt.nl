'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import { cn } from '~/lib/utils';

import type { Point } from './slices';

const COUNT = 9;
const LONGEST_FALL_MS = 900;
const SPREAD = 0.22;
const FALL = 0.55;
const TURN = 260;

const LOOKS = [
    'bg-primary-700 rounded-[40%_60%_38%_62%/62%_44%_56%_38%] [--crumb-size:0.034]',
    'bg-primary-500 rounded-[58%_42%_63%_37%/45%_60%_40%_55%] [--crumb-size:0.045]',
    'bg-primary-100 rounded-[58%_42%_63%_37%/45%_60%_40%_55%] [--crumb-size:0.028]',
] as const;

function between(low: number, high: number): number {
    return low + Math.random() * (high - low);
}

function at(x: number, y: number): string {
    return `${x}px ${y}px`;
}

function fall(crumb: Element, from: Point, size: number): Animation {
    const x = (from.x + between(-0.1, 0.1)) * size;
    const y = (from.y + between(-0.1, 0.1)) * size;
    const drift = between(-SPREAD, SPREAD) * size;

    return crumb.animate(
        [
            {
                easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)',
                opacity: 1,
                rotate: '0deg',
                translate: at(x, y),
            },
            {
                easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
                offset: 0.3,
                opacity: 1,
                translate: at(
                    x + drift * 0.45,
                    y - between(0.02, 0.1) * size,
                ),
            },
            {
                opacity: 0,
                rotate: `${between(-TURN, TURN)}deg`,
                translate: at(
                    x + drift,
                    y + between(FALL * 0.6, FALL) * size,
                ),
            },
        ],
        { duration: between(LONGEST_FALL_MS * 0.75, LONGEST_FALL_MS) },
    );
}

export function Crumbs({
    from,
    onFallen,
}: {
    readonly from: Point;
    readonly onFallen: () => void;
}) {
    const place = useRef<HTMLSpanElement>(null);
    const drop = useEffectEvent((element: HTMLElement) =>
        Promise.allSettled(
            [...element.children].map(
                (crumb) => fall(crumb, from, element.offsetWidth).finished,
            ),
        ),
    );
    const finish = useEffectEvent(onFallen);

    useEffect(() => {
        const element = place.current;
        if (element) {
            void drop(element).then(() => finish());
        }
    }, []);

    return (
        <span className="pointer-events-none absolute inset-0" ref={place}>
            {Array.from({ length: COUNT }, (_, crumb) => (
                <span
                    className={cn(
                        'absolute top-1/2 left-1/2 h-[calc(var(--missing-dish)*var(--crumb-size))] w-[calc(var(--missing-dish)*var(--crumb-size)*1.25)] opacity-0',
                        LOOKS[crumb % LOOKS.length],
                    )}
                    key={crumb}
                />
            ))}
        </span>
    );
}
