'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import { useLayoutEffect, useRef } from 'react';

import { play } from '~/components/motion/effects';
import { hasReducedMotion } from '~/components/motion/reduced';

const GLIDE_MS = 320;

export function GlidingAmount({ cents }: { readonly cents: Cents }) {
    const place = useRef<HTMLSpanElement>(null);
    const widthBefore = useRef<number | null>(null);
    const text = amountText(cents);

    useLayoutEffect(() => {
        const element = place.current;
        if (!element) {
            return;
        }
        const from = widthBefore.current;
        const to = element.offsetWidth;
        widthBefore.current = to;
        if (from !== null && from !== to && !hasReducedMotion()) {
            play(
                element,
                [{ width: `${from}px` }, { width: `${to}px` }],
                { delay: 0, duration: GLIDE_MS },
            );
        }
    }, [text]);

    return (
        <span
            className="inline-block overflow-clip font-extrabold whitespace-nowrap tabular-nums"
            ref={place}
        >
            {text}
        </span>
    );
}
