'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { useInView } from 'motion/react';
import { useEffect, useEffectEvent, useRef } from 'react';

import { isBelowScreen } from './in-view';
import type { MotionStyle } from './timing';

export const RevealMovement = {
    Aperture: 'aperture',
    Climb: 'climb',
    Deal: 'deal',
    Dock: 'dock',
    Iris: 'iris',
    Lift: 'lift',
    Pop: 'pop',
    Rise: 'rise',
    Stretch: 'stretch',
    Title: 'title',
    Today: 'today',
    Twirl: 'twirl',
    Unroll: 'unroll',
    Word: 'word',
} as const;

export type RevealMovement =
    (typeof RevealMovement)[keyof typeof RevealMovement];

const Revealed = { Shown: 'shown', Waiting: 'waiting' } as const;

const DEEP_ENOUGH = '0px 0px -24px 0px';

interface Moving {
    readonly movement: RevealMovement;
    readonly time: number;
    readonly wait?: number | undefined;
}

function revealStyle({ movement, time, wait = 0 }: Moving): MotionStyle {
    return {
        '--reveal-name': `entrance-${movement}`,
        '--reveal-time': `${time}ms`,
        '--reveal-wait': `${wait}ms`,
    };
}

export interface RevealPartProps
    extends useRender.ComponentProps<'div'>, Moving {}

export function RevealPart({
    movement,
    render,
    time,
    wait,
    ...props
}: RevealPartProps) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className:
                    'in-unrevealed:opacity-0 in-revealing:animate-reveal',
                style: revealStyle({ movement, time, wait }),
            },
            props,
        ),
        render,
    });
}

function isMoving(element: HTMLElement): boolean {
    return element
        .getAnimations()
        .some(
            (animation) =>
                animation instanceof CSSAnimation &&
                animation.playState === 'running',
        );
}

export interface RevealProps extends useRender.ComponentProps<'div'> {
    readonly isRevealed?: boolean | undefined;
    readonly moving?: Moving | undefined;
    readonly startsAtOnce?: boolean;
}

export function Reveal({
    isRevealed,
    moving,
    ref,
    render,
    startsAtOnce = false,
    ...props
}: RevealProps) {
    const part = useRef<HTMLElement>(null);
    const isOnScreen = useInView(part);
    const isDeepEnough = useInView(part, { margin: DEEP_ENOUGH });

    const follow = (): void => {
        const element = part.current;
        if (!element || startsAtOnce || isMoving(element)) {
            return;
        }
        if (isRevealed ?? isDeepEnough) {
            if (element.dataset.reveal === Revealed.Waiting) {
                element.dataset.reveal = Revealed.Shown;
            }
        } else if (isRevealed === false || isBelowScreen(element)) {
            element.dataset.reveal = Revealed.Waiting;
        } else if (!isOnScreen) {
            delete element.dataset.reveal;
        }
    };
    const onViewChange = useEffectEvent(follow);

    const showAtOnce = (): void => {
        const element = part.current;
        if (element?.dataset.reveal === Revealed.Waiting) {
            element.dataset.reveal = Revealed.Shown;
        }
        for (const animation of element?.getAnimations({ subtree: true }) ??
            []) {
            if (animation instanceof CSSAnimation) {
                animation.finish();
            }
        }
    };

    useEffect(() => {
        onViewChange();
    }, [isDeepEnough, isOnScreen, isRevealed]);

    return useRender({
        defaultTagName: 'div',
        props: {
            ...mergeProps<'div'>(
                {
                    className: moving
                        ? 'unrevealed:opacity-0 revealing:animate-reveal'
                        : undefined,
                    onAnimationEnd: follow,
                    onFocus: showAtOnce,
                    style: moving ? revealStyle(moving) : undefined,
                },
                props,
            ),
            'data-reveal': startsAtOnce ? Revealed.Shown : undefined,
        },
        ref: ref ? [part, ref] : part,
        render,
    });
}
