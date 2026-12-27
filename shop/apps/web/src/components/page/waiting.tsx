'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import {
    type AnimationEvent,
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { MessageType, showMessage } from '~/components/messages';
import { hasReducedMotion } from '~/components/motion/reduced';
import { TOO_SLOW } from '~/components/problem-text/general';
import { cn } from '~/lib/utils';

export const WaitingLook = {
    Contents: 'contents',
    Parts: 'parts',
} as const;

export type WaitingLook = (typeof WaitingLook)[keyof typeof WaitingLook];

export const WaitingShape = {
    Box: 'box',
    Dots: 'dots',
    Gone: 'gone',
    Text: 'text',
} as const;

export type WaitingShape = (typeof WaitingShape)[keyof typeof WaitingShape];

export const WaitingLimit = {
    Action: 20_000,
    Reading: 10_000,
} as const;

export type WaitingLimit = (typeof WaitingLimit)[keyof typeof WaitingLimit];

const SHORTEST_MS = 400;
const BEAT = 'pulse';
const GLIDE_MS = 220;
const LEAST_GLIDE = 0.5;
const DOTS = [0, 1, 2] as const;

const FADES = 'duration-380 motion-reduce:transition-none';
const BREATHES =
    'motion-safe:animate-pulse motion-safe:[animation-duration:2.2s]';
const HIDES_LETTERS = '[-webkit-text-fill-color:transparent]';
const SOFT =
    'pointer-events-none border-transparent! bg-primary-400/50! decoration-transparent duration-180 select-none [&_svg]:opacity-0';

const SHAPES: Readonly<
    Record<WaitingShape, { readonly rest: string; readonly waiting: string }>
> = {
    [WaitingShape.Box]: {
        rest: 'transition-[background-color,opacity,-webkit-text-fill-color]',
        waiting: cn(SOFT, BREATHES, HIDES_LETTERS, '[&_img]:opacity-0'),
    },
    [WaitingShape.Dots]: {
        rest: 'relative inline-block transition-[scale,-webkit-text-fill-color] duration-500 ease-spring',
        waiting: cn(HIDES_LETTERS, 'scale-90 duration-180'),
    },
    [WaitingShape.Gone]: {
        rest: 'transition-opacity',
        waiting: 'pointer-events-none opacity-0 duration-180',
    },
    [WaitingShape.Text]: {
        rest: 'rounded-[0.4em] box-decoration-clone transition-[background-color,opacity,-webkit-text-fill-color]',
        waiting: cn(SOFT, BREATHES, HIDES_LETTERS),
    },
};

const IsShown = createContext(false);

function useShownWaiting(isWaiting: boolean, longest: WaitingLimit): boolean {
    const startedAt = useRef(0);
    const [isHeld, setIsHeld] = useState(false);
    const [isEnded, setIsEnded] = useState(false);

    useEffect(() => {
        if (!isWaiting) {
            return;
        }
        const end = (): void => {
            setIsEnded(true);
            setIsHeld(false);
        };
        const endAfterReturn = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                end();
            }
        };
        startedAt.current = performance.now();
        setIsHeld(true);
        const clock = window.setTimeout(() => {
            end();
            showMessage({ kind: MessageType.Error, text: TOO_SLOW });
        }, longest);
        window.addEventListener('pageshow', endAfterReturn);

        return () => {
            window.clearTimeout(clock);
            window.removeEventListener('pageshow', endAfterReturn);
            setIsEnded(false);
        };
    }, [isWaiting, longest]);

    useEffect(() => {
        if (isWaiting || !isHeld) {
            return;
        }
        const left = startedAt.current + SHORTEST_MS - performance.now();
        const clock = window.setTimeout(setIsHeld, Math.max(0, left), false);

        return () => {
            window.clearTimeout(clock);
        };
    }, [isHeld, isWaiting]);

    return (isWaiting || isHeld) && !isEnded;
}

function joinBeat({ animationName, target }: AnimationEvent): void {
    if (animationName !== BEAT || !(target instanceof Element)) {
        return;
    }
    for (const animation of target.getAnimations()) {
        if (
            animation instanceof CSSAnimation &&
            animation.animationName === BEAT
        ) {
            animation.startTime = 0;
        }
    }
}

export interface WaitingProps extends useRender.ComponentProps<'div'> {
    readonly isWaiting: boolean;
    readonly longest?: WaitingLimit;
    readonly look?: WaitingLook;
}

export function Waiting({
    isWaiting,
    longest = WaitingLimit.Action,
    look = WaitingLook.Parts,
    render,
    ...props
}: WaitingProps) {
    const isShown = useShownWaiting(isWaiting, longest);
    const fades = look === WaitingLook.Contents;
    const element = useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                'aria-busy': isShown,
                className: cn(
                    fades && ['transition-opacity', FADES],
                    fades &&
                        isShown &&
                        'pointer-events-none opacity-45 duration-180 [&_nav]:pointer-events-auto',
                ),
                onAnimationStart: joinBeat,
            },
            props,
        ),
        render,
    });

    return (
        <IsShown value={isShown}>
            {element}
            <span className="sr-only" role="status">
                {isShown && 'Even geduld'}
            </span>
        </IsShown>
    );
}

function Dots() {
    return (
        <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center gap-[0.13em]"
        >
            {DOTS.map((dot) => (
                <span
                    className="size-[0.25em] rounded-pill bg-current motion-safe:animate-waiting-dot nth-2:[animation-delay:180ms] nth-3:[animation-delay:360ms]"
                    key={dot}
                />
            ))}
        </span>
    );
}

export interface WaitingPartProps extends useRender.ComponentProps<'span'> {
    readonly shape?: WaitingShape;
}

export function WaitingPart({
    children,
    render,
    shape = WaitingShape.Text,
    ...props
}: WaitingPartProps) {
    const isShown = useContext(IsShown);
    const { rest, waiting } = SHAPES[shape];

    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>(
            {
                children: (
                    <>
                        {children}
                        {isShown && shape === WaitingShape.Dots && <Dots />}
                    </>
                ),
                className: cn(FADES, rest, isShown && waiting),
            },
            props,
        ),
        render,
    });
}

export function GlidingNumber({ children }: { readonly children: string }) {
    const place = useRef<HTMLSpanElement>(null);
    const settled = useRef<number | null>(null);
    const glide = useRef<Animation | null>(null);

    useLayoutEffect(() => {
        const element = place.current;
        if (!element) {
            return;
        }
        const from =
            glide.current?.playState === 'running'
                ? element.getBoundingClientRect().width
                : settled.current;
        glide.current?.cancel();
        const to = element.getBoundingClientRect().width;
        settled.current = to;
        if (
            from !== null &&
            Math.abs(to - from) >= LEAST_GLIDE &&
            !hasReducedMotion()
        ) {
            glide.current = element.animate(
                [{ width: `${from}px` }, { width: `${to}px` }],
                { duration: GLIDE_MS, easing: 'ease-in-out' },
            );
        }
    }, [children]);

    return (
        <span
            className="inline-block overflow-x-clip whitespace-nowrap"
            ref={place}
        >
            {children}
        </span>
    );
}
