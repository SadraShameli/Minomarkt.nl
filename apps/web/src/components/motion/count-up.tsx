'use client';

import { numberText } from '@minomarkt/shared/format';
import { animate } from 'motion/react';
import { useState } from 'react';

import { type Movement, usePlayOnEnter } from './enter';

const NUMBER = /\d+(?:\.\d{3})*/;
const COUNT_WAIT = 100;
const COUNT_TIME = 1100;
const SECOND = 1000;

export interface CountedText {
    readonly after: string;
    readonly before: string;
    readonly end: number;
    readonly number: string;
}

export function findNumber(text: string): CountedText | null {
    const match = NUMBER.exec(text);
    if (!match) {
        return null;
    }
    const [number] = match;
    const end = Number(number.replaceAll('.', ''));

    return end === 0
        ? null
        : {
              after: text.slice(match.index + number.length),
              before: text.slice(0, match.index),
              end,
              number,
          };
}

export function formatCount(
    { end, number }: CountedText,
    progress: number,
): string {
    const value = Math.round(end * progress);

    return number.includes('.') ? numberText(value) : String(value);
}

function slowDown(progress: number): number {
    return 1 - (1 - progress) ** 3;
}

export function CountUp({ children }: { readonly children: string }) {
    const [progress, setProgress] = useState(1);
    const counted = findNumber(children);

    usePlayOnEnter(({ isOpening, wait }): readonly Movement[] => {
        if (isOpening || !counted) {
            return [];
        }
        setProgress(0);
        const count = animate(0, 1, {
            delay: (wait + COUNT_WAIT) / SECOND,
            duration: COUNT_TIME / SECOND,
            ease: slowDown,
            onUpdate: setProgress,
        });

        return [{ finish: () => count.complete(), finished: count.finished }];
    });

    if (!counted) {
        return children;
    }

    return (
        <>
            {counted.before}
            <span
                aria-hidden="true"
                className="inline-grid text-end whitespace-nowrap"
            >
                <span className="invisible col-start-1 row-start-1 select-none">
                    {counted.number}
                </span>
                <span className="col-start-1 row-start-1">
                    {formatCount(counted, progress)}
                </span>
            </span>
            <span className="sr-only select-none">{counted.number}</span>
            {counted.after}
        </>
    );
}
