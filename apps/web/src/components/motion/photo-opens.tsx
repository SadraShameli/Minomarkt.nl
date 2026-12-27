'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';

import { PHOTO_PACE, photoOrder } from './details';

export interface PhotoOpensProps extends useRender.ComponentProps<'span'> {
    readonly order?: number;
}

export function PhotoOpens({ order = 0, render, ...props }: PhotoOpensProps) {
    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>(
            {
                className: `${PHOTO_PACE} rounded-(--photo-corner) in-entering:animate-enter-photo`,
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
                className: `${PHOTO_PACE} in-entering:animate-enter-photo-mark`,
                style: photoOrder(order),
            },
            props,
        ),
        render,
    });
}
