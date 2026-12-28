'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { useInView } from 'motion/react';
import {
    createContext,
    type ReactNode,
    type Ref,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import {
    type Entrance,
    type EntranceEffect,
    ENTRANCES,
    moveInside,
    waitOfBeat,
} from './effects';
import { enterInTurn, isBeyondScreen, waitForOpening } from './in-view';
import { hasReducedMotion } from './reduced';
import type { MotionStyle } from './timing';

const Entered = {
    Entering: 'entering',
    Opening: 'opening',
    Shown: 'shown',
    Waiting: 'waiting',
} as const;

const DEEP_ENOUGH = '0px 0px -5% 0px';
const HALF = 0.5;

export interface EntranceMoment {
    readonly drawingWait: number;
    readonly isOpening: boolean;
    readonly wait: number;
}

export type Movement = Pick<Animation, 'finish'> & {
    readonly finished: Promise<unknown>;
};

type PlayInside = (moment: EntranceMoment) => readonly Movement[];

const InnerParts = createContext<Set<PlayInside> | null>(null);
const HasArrived = createContext(false);

export function Arrived({ children }: { readonly children: ReactNode }) {
    return <HasArrived value>{children}</HasArrived>;
}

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

function styleMovementsOf(element: HTMLElement): Animation[] {
    return element
        .getAnimations({ subtree: true })
        .filter(
            (animation) =>
                (animation instanceof CSSAnimation ||
                    animation instanceof CSSTransition) &&
                animation.timeline === document.timeline &&
                animation.effect instanceof KeyframeEffect &&
                animation.effect.getTiming().iterations !== Infinity &&
                animation.effect.target?.closest('[data-enter]') === element,
        );
}

function timeUntilStart(animation: Animation | undefined): number {
    const { delay = 0 } = animation?.effect?.getTiming() ?? {};

    return Math.max(0, delay - Number(animation?.currentTime ?? 0));
}

export interface EnterProps extends Omit<
    useRender.ComponentProps<'div'>,
    'ref'
> {
    readonly beat?: number | undefined;
    readonly effect?: EntranceEffect;
    readonly ref?: Ref<HTMLElement> | undefined;
}

export function Enter({
    beat,
    effect,
    onFocus,
    ref,
    render,
    ...props
}: EnterProps) {
    const entrance: Partial<Entrance> = effect ? ENTRANCES[effect] : {};
    const { classes = '', drawingWait = 0, step = 0, time = 0 } = entrance;
    const hasArrived = useContext(HasArrived);
    const part = useRef<HTMLElement>(null);
    const movements = useRef<readonly Movement[] | null>(null);
    const [rounds, setRounds] = useState(0);
    const [innerParts] = useState(() => new Set<PlayInside>());
    const isOnScreen = useInView(part);
    const isDeepEnough = useInView(part, { margin: DEEP_ENOUGH });
    const isHalfInView = useInView(part, { amount: HALF });
    const mayStart = isDeepEnough || isHalfInView;
    const isAboutToStart = mayStart || isOnScreen;

    const follow = (
        started: readonly Movement[],
        wait: number,
        isOpening: boolean,
    ): void => {
        const moment = { drawingWait: wait + drawingWait, isOpening, wait };
        const all = [
            ...started,
            ...[...innerParts].flatMap((play) => play(moment)),
        ];
        movements.current = all;
        void Promise.allSettled(all.map(({ finished }) => finished)).then(
            () => {
                movements.current = null;
                if (part.current) {
                    part.current.dataset.entered = Entered.Shown;
                    delete part.current.dataset.pressed;
                }
                setRounds((round) => round + 1);
            },
        );
    };

    const settle = useEffectEvent((): void => {
        const element = part.current;
        if (!element || movements.current) {
            return;
        }
        const { entered } = element.dataset;
        const isBeyond = isBeyondScreen(element);
        if (entered === Entered.Opening && !isBeyond && !hasReducedMotion()) {
            const started = styleMovementsOf(element);
            const wait = timeUntilStart(started[0]);
            waitForOpening(step === 0 ? 0 : wait + step);
            follow(started, wait, true);
        } else if (entered !== Entered.Waiting || !isAboutToStart) {
            element.dataset.entered = isBeyond
                ? Entered.Waiting
                : Entered.Shown;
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
        const inside = effect ? moveInside(element, effect, wait) : [];
        element.dataset.entered = Entered.Entering;
        follow([...styleMovementsOf(element), ...inside], wait, false);
    });

    const showAtOnce: EnterProps['onFocus'] = (event) => {
        onFocus?.(event);
        const element = part.current;
        if (element?.dataset.entered === Entered.Waiting) {
            element.dataset.entered = Entered.Shown;
        }
        if (element?.dataset.pressed !== undefined) {
            return;
        }
        for (const movement of movements.current ?? []) {
            movement.finish();
        }
    };

    useEffect(() => {
        settle();
    }, [isOnScreen, rounds]);

    useEffect(() => {
        const element = part.current;
        if (!mayStart || element?.dataset.entered !== Entered.Waiting) {
            return;
        }

        return enterInTurn({
            element,
            enter: (wait) => enter(element, wait),
            isImmediate: step === 0,
            step,
        });
    }, [mayStart, step]);

    const style: MotionStyle | undefined = effect && {
        '--enter-time': `${time}ms`,
        '--enter-wait': `${waitOfBeat(beat ?? 0)}ms`,
    };
    const element = useRender({
        defaultTagName: 'div',
        props: {
            ...mergeProps<'div'>(
                {
                    className: `waiting:opacity-0 ${classes}`,
                    style,
                },
                props,
            ),
            'data-enter': effect ?? '',
            'data-entered':
                beat === undefined || hasArrived ? undefined : Entered.Opening,
            onFocus: showAtOnce,
        },
        ref: ref ? [part, ref] : part,
        render,
    });

    return <InnerParts value={innerParts}>{element}</InnerParts>;
}
