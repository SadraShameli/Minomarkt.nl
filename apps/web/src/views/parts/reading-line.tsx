'use client';

import { type RefObject, useEffect, useRef } from 'react';

import { followPage, onNextFrame } from '~/lib/follow-page';

import { READING_TEXT_MARK } from './reading-mark';

const EYES = 0.6;
const LAST_SCREEN = 0.3;
const READING_TEXT = `[${READING_TEXT_MARK}]`;

export function readShare(
    { height, top }: Pick<DOMRect, 'height' | 'top'>,
    screen: number,
): number {
    const share = (screen * EYES - top) / (height - screen * LAST_SCREEN);
    return Math.min(1, Math.max(0, share));
}

function followReading(
    line: RefObject<HTMLSpanElement | null>,
    clearsAfterText: boolean,
): () => void {
    const update = (): void => {
        const box = document
            .querySelector(READING_TEXT)
            ?.getBoundingClientRect();
        if (line.current && box) {
            const isPast = clearsAfterText && box.bottom < 0;
            const share = isPast ? 0 : readShare(box, window.innerHeight);
            line.current.style.scale = `${share} 1`;
        }
    };
    const updating = onNextFrame(update);
    const stopFollowing = followPage({
        hear: updating.plan,
        hearsInside: false,
        moves: ['scroll', 'resize'],
    });
    update();
    return () => {
        stopFollowing();
        updating.cancel();
    };
}

export function ReadingLine({
    clearsAfterText = false,
}: {
    readonly clearsAfterText?: boolean;
}) {
    const line = useRef<HTMLSpanElement>(null);

    useEffect(() => followReading(line, clearsAfterText), [clearsAfterText]);

    return (
        <span
            aria-hidden
            className="pointer-events-none fixed inset-x-0 top-0 z-120 h-1.25 origin-left scale-x-0 bg-primary-500 motion-reduce:hidden desktop:hidden rtl:origin-right print:hidden"
            ref={line}
        />
    );
}
