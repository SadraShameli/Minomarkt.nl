'use client';

import { numberText } from '@minomarkt/shared/format';
import type { Locale } from '@minomarkt/shared/values/locale';
import { useLocale } from 'next-intl';
import { useRef, useState } from 'react';

import { runClock } from './clock';
import { type Movement, usePlayOnEnter } from './enter';

const NUMBER = /\d+(?:[.,\u00A0\u202F]\d{3})*/;
const NOT_A_DIGIT = /\D/g;
const COUNT_WAIT = 100;
const COUNT_TIME = 1100;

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
    const end = Number(number.replaceAll(NOT_A_DIGIT, ''));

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
    locale: Locale,
): string {
    const value = Math.round(end * progress);

    return numberText(value, { useGrouping: number !== String(end) }, locale);
}

function slowDown(progress: number): number {
    return 1 - (1 - progress) ** 3;
}

export function CountUp({ children }: { readonly children: string }) {
    const locale = useLocale();
    const [progress, setProgress] = useState(1);
    const number = useRef<HTMLSpanElement>(null);
    const counted = findNumber(children);

    usePlayOnEnter(({ isOpening, wait }): readonly Movement[] => {
        if (isOpening || !number.current) {
            return [];
        }

        return [
            runClock(
                number.current,
                { delay: wait + COUNT_WAIT, duration: COUNT_TIME },
                (share) => setProgress(slowDown(share)),
            ),
        ];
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
                ref={number}
            >
                <span className="invisible col-start-1 row-start-1 select-none">
                    {counted.number}
                </span>
                <span className="col-start-1 row-start-1">
                    {formatCount(counted, progress, locale)}
                </span>
            </span>
            <span className="sr-only select-none">{counted.number}</span>
            {counted.after}
        </>
    );
}
