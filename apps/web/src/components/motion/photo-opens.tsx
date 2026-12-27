'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';

import type { MotionStyle } from './timing';

const PACE =
    '[--photo-ease:var(--ease-soft)] [--photo-step:50ms] [--photo-time:600ms] desktop:[--photo-ease:var(--ease-shutter)] desktop:[--photo-step:110ms] desktop:[--photo-time:950ms]';

function photoOrder(order: number): MotionStyle {
    return { '--photo-order': String(order) };
}

export interface PhotoOpensProps extends useRender.ComponentProps<'span'> {
    readonly order?: number | undefined;
}

export function PhotoOpens({ order = 0, render, ...props }: PhotoOpensProps) {
    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>(
            {
                className: `${PACE} rounded-(--photo-corner) in-entering:animate-enter-photo`,
                style: photoOrder(order),
            },
            props,
        ),
        render,
    });
}

export function PhotoMark({ order = 0, render, ...props }: PhotoOpensProps) {
    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>(
            {
                className: `${PACE} in-entering:animate-enter-photo-mark`,
                style: photoOrder(order),
            },
            props,
        ),
        render,
    });
}
