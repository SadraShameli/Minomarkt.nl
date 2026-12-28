'use client';

import { useLayoutEffect, useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';

const GLIDE = { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

export function OpeningGlide({ title }: { readonly title: string }) {
    const mark = useRef<HTMLSpanElement>(null);
    const settled = useRef<number | null>(null);
    const glide = useRef<Animation | null>(null);

    useLayoutEffect(() => {
        const opening = mark.current?.closest('section');
        if (!opening) {
            return;
        }
        glide.current?.cancel();
        const before = settled.current;
        const { bottom, height } = opening.getBoundingClientRect();
        settled.current = height;
        const missing = before === null ? 0 : before - height;
        if (missing === 0 || bottom <= 0 || hasReducedMotion()) {
            return;
        }
        const padding = Number.parseFloat(
            getComputedStyle(opening).paddingBottom,
        );
        glide.current = opening.animate(
            missing > 0
                ? [
                      { paddingBottom: `${padding + missing}px` },
                      { paddingBottom: `${padding}px` },
                  ]
                : [{ marginBottom: `${missing}px` }, { marginBottom: '0px' }],
            GLIDE,
        );
    }, [title]);

    return <span hidden ref={mark} />;
}
