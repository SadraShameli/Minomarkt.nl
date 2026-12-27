'use client';

import { useLayoutEffect, useRef } from 'react';

import { cn } from '~/lib/utils';

import { play } from './effects';
import { hasReducedMotion } from './reduced';

type Place = Pick<DOMRect, 'bottom' | 'left' | 'right' | 'top'>;

const GLIDE_MS = 400;

const justLeft = new Map<string, Place>();

function placeInList(marker: Element): Place | null {
    const { bottom, left, right, top, width } = marker.getBoundingClientRect();
    const list = marker.closest('nav')?.getBoundingClientRect();

    return list === undefined || width === 0
        ? null
        : {
              bottom: bottom - list.top,
              left: left - list.left,
              right: right - list.left,
              top: top - list.top,
          };
}

function glideFrom(from: Place, marker: Element): void {
    const to = placeInList(marker);
    if (to) {
        const inset = [
            from.top - to.top,
            to.right - from.right,
            to.bottom - from.bottom,
            from.left - to.left,
        ];
        play(
            marker,
            [
                { inset: inset.map((side) => `${side}px`).join(' ') },
                { inset: '0px' },
            ],
            { delay: 0, duration: GLIDE_MS },
        );
    }
}

export function GlidingMarker({
    className,
    name,
}: {
    readonly className?: string;
    readonly name: string;
}) {
    const marker = useRef<HTMLSpanElement>(null);

    useLayoutEffect(() => {
        const element = marker.current;
        if (!element) {
            return;
        }
        const from = justLeft.get(name);
        if (from && !hasReducedMotion()) {
            glideFrom(from, element);
        }

        return () => {
            const place = placeInList(element);
            if (place) {
                justLeft.set(name, place);
                queueMicrotask(() => justLeft.delete(name));
            }
        };
    }, [name]);

    return (
        <span
            aria-hidden
            className={cn('pointer-events-none absolute -z-1', className)}
            ref={marker}
        />
    );
}
