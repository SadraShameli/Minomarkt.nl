'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { useTranslations } from 'next-intl';
import {
    type AnimationEvent,
    createContext,
    useContext,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { MessageType, showMessage } from '~/components/messages';
import { hasReducedMotion } from '~/components/motion/reduced';
import { cn } from '~/lib/utils';

export const WaitingLook = {
    Contents: 'contents',
    Parts: 'parts',
} as const;

export type WaitingLook = (typeof WaitingLook)[keyof typeof WaitingLook];

export const WaitingShape = {
    Box: 'box',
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

const FADES = 'duration-380';
const BREATHES =
    'animate-pulse [animation-duration:2.2s]';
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
    const t = useTranslations('common.list');
    const startedAt = useRef(0);
    const [isHeld, setIsHeld] = useState(false);
    const [isEnded, setIsEnded] = useState(false);

    if (isWaiting && !isHeld && !isEnded) {
        setIsHeld(true);
    }

    const complain = useEffectEvent(() => {
        showMessage({ kind: MessageType.Error, text: t('tooLong') });
    });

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
        const clock = window.setTimeout(() => {
            end();
            complain();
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
    readonly longest?: WaitingLimit | undefined;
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
    const t = useTranslations('common');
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
                {isShown && t('wait')}
            </span>
        </IsShown>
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
                children,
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
