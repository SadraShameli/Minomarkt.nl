'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import {
    createContext,
    type Ref,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { type EntranceEffect, ENTRANCES, waitOfBeat } from './effects';
import {
    enterInTurn,
    EntranceStart,
    isBelowScreen,
    usePartInView,
    waitForOpening,
} from './in-view';
import { hasReducedMotion } from './reduced';
import type { MotionStyle } from './timing';

const Entered = {
    Entering: 'entering',
    Opening: 'opening',
    Shown: 'shown',
    Waiting: 'waiting',
} as const;

export interface EntranceMoment {
    readonly drawingWait: number;
    readonly isOpening: boolean;
    readonly wait: number;
}

export type Movement = Pick<Animation, 'finish'> & {
    readonly finished: Promise<unknown>;
};

type PlayInside = (moment: EntranceMoment) => readonly Movement[];

export const EntranceGate = createContext(true);

const InnerParts = createContext<Set<PlayInside> | null>(null);

export function usePlayOnEnter(play: PlayInside): void {
    const innerParts = useContext(InnerParts);
    const onEnter = useEffectEvent(play);

    useEffect(() => {
        if (!innerParts) {
            return;
        }
        const enter: PlayInside = (moment) => onEnter(moment);
        innerParts.add(enter);

        return () => {
            innerParts.delete(enter);
        };
    }, [innerParts]);
}

function styleMovementsOf(element: HTMLElement): CSSAnimation[] {
    return element
        .getAnimations({ subtree: true })
        .filter(
            (animation): animation is CSSAnimation =>
                animation instanceof CSSAnimation &&
                animation.effect instanceof KeyframeEffect &&
                animation.effect.target?.closest('[data-enter]') === element,
        );
}

function timeUntilStart(animation: CSSAnimation | undefined): number {
    const { delay = 0 } = animation?.effect?.getTiming() ?? {};
    const passed = Number(animation?.currentTime ?? 0);

    return Math.max(0, delay - passed);
}

export interface EnterProps extends Omit<
    useRender.ComponentProps<'div'>,
    'ref'
> {
    readonly beat?: number | undefined;
    readonly effect: EntranceEffect;
    readonly ref?: Ref<HTMLElement> | undefined;
}

export function Enter({ beat, effect, ref, render, ...props }: EnterProps) {
    const {
        classes,
        drawingDelay,
        isImmediate,
        moveInside,
        startsAtEdge,
        step,
        time,
    } = ENTRANCES[effect];
    const part = useRef<HTMLElement>(null);
    const movements = useRef<readonly Movement[] | null>(null);
    const isOpen = useContext(EntranceGate);
    const [innerParts] = useState(() => new Set<PlayInside>());
    const { hasReachedStart, isOnScreen } = usePartInView(
        part,
        startsAtEdge ? EntranceStart.AtEdge : EntranceStart.Inside,
    );

    const rest = (element: HTMLElement): void => {
        element.dataset.entered =
            isBelowScreen(element) || !isOpen ? Entered.Waiting : Entered.Shown;
    };

    const follow = (
        element: HTMLElement,
        moment: EntranceMoment,
        started: readonly Movement[],
    ): void => {
        const all = [
            ...started,
            ...[...innerParts].flatMap((play) => play(moment)),
        ];
        movements.current = all;
        void Promise.allSettled(all.map(({ finished }) => finished)).then(
            () => {
                if (movements.current === all) {
                    movements.current = null;
                    rest(element);
                }
            },
        );
    };

    const followOpening = (element: HTMLElement): void => {
        const started = styleMovementsOf(element);
        const wait = timeUntilStart(started[0]);
        waitForOpening(isImmediate ? 0 : wait + step);
        follow(
            element,
            { drawingWait: wait + drawingDelay, isOpening: true, wait },
            started,
        );
    };

    const settle = useEffectEvent((): void => {
        const element = part.current;
        if (!element || movements.current) {
            return;
        }
        if (
            element.dataset.entered === Entered.Opening &&
            !isBelowScreen(element) &&
            !hasReducedMotion()
        ) {
            followOpening(element);
        } else if (!isOnScreen || !isOpen) {
            rest(element);
        }
    });

    const enter = useEffectEvent((element: HTMLElement, wait: number): void => {
        if (element.dataset.entered !== Entered.Waiting) {
            return;
        }
        if (hasReducedMotion()) {
            element.dataset.entered = Entered.Shown;

            return;
        }
        element.style.setProperty('--enter-wait', `${wait}ms`);
        const inside = moveInside?.(element, wait) ?? [];
        element.dataset.entered = Entered.Entering;
        follow(
            element,
            { drawingWait: wait + drawingDelay, isOpening: false, wait },
            [...styleMovementsOf(element), ...inside],
        );
    });

    const showAtOnce = (): void => {
        const element = part.current;
        if (element?.dataset.entered === Entered.Waiting) {
            element.dataset.entered = Entered.Shown;
        }
        for (const movement of movements.current ?? []) {
            movement.finish();
        }
    };

    useEffect(
        () => () => {
            movements.current = null;
        },
        [],
    );

    useEffect(() => {
        settle();
    }, [isOnScreen, isOpen]);

    useEffect(() => {
        const element = part.current;
        if (
            !hasReachedStart ||
            !isOpen ||
            element?.dataset.entered !== Entered.Waiting
        ) {
            return;
        }

        return enterInTurn({
            element,
            enter: (wait) => enter(element, wait),
            isImmediate,
            step,
        });
    }, [hasReachedStart, isImmediate, isOpen, step]);

    const style: MotionStyle = {
        '--enter-time': `${time}ms`,
        '--enter-wait': `${waitOfBeat(beat ?? 0)}ms`,
    };
    const element = useRender({
        defaultTagName: 'div',
        props: {
            ...mergeProps<'div'>(
                {
                    className: `waiting:opacity-0 ${classes ?? ''}`,
                    onFocus: showAtOnce,
                    style,
                },
                props,
            ),
            'data-enter': effect,
            'data-entered': beat === undefined ? undefined : Entered.Opening,
        },
        ref: ref ? [part, ref] : part,
        render,
    });

    return <InnerParts value={innerParts}>{element}</InnerParts>;
}
