'use client';

import { PresenceContext } from 'motion/react';
import {
    type ComponentProps,
    type RefObject,
    useContext,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { play } from '~/components/motion/effects';
import { useLeaving } from '~/components/motion/presence';
import { hasReducedMotion } from '~/components/motion/reduced';
import { cn } from '~/lib/utils';

interface Look {
    readonly height: string;
    readonly opacity: string;
}

const FOLDED: Look = { height: '0px', opacity: '0' };
const FOLD = { delay: 0, duration: 420 } as const;

function lookOf(element: Element): Look {
    const { height, opacity } = getComputedStyle(element);
    return { height, opacity };
}

function stop(element: Element): void {
    for (const movement of element.getAnimations()) {
        movement.cancel();
    }
}

function open(element: HTMLElement, from: Look): void {
    stop(element);
    element.style.overflow = 'clip';
    play(element, [{ ...from }, { ...lookOf(element) }], FOLD).onfinish =
        () => {
            element.style.removeProperty('overflow');
        };
}

function fold(element: HTMLElement): void {
    const from = lookOf(element);
    stop(element);
    element.style.overflow = 'clip';
    play(element, [{ ...from }, { ...FOLDED }], { ...FOLD, fill: 'forwards' });
}

function useFolding<Part extends HTMLElement>(): RefObject<Part | null> {
    const part = useRef<Part>(null);
    const hasStood = useRef(false);
    const presence = useContext(PresenceContext);
    const [isAdded] = useState(presence?.initial !== false);
    const isLeaving = useLeaving(part);

    useLayoutEffect(() => {
        const element = part.current;
        const isBack = hasStood.current;
        hasStood.current = true;
        if (!element || hasReducedMotion()) {
            return;
        }
        if (isLeaving) {
            fold(element);
        } else if (isBack) {
            open(element, lookOf(element));
        } else if (isAdded) {
            open(element, FOLDED);
        }
    }, [isAdded, isLeaving]);

    return part;
}

export function FoldingItem({
    className,
    ...props
}: Omit<ComponentProps<'li'>, 'ref'>) {
    const item = useFolding<HTMLLIElement>();

    return <li {...props} className={cn('flow-root', className)} ref={item} />;
}

export function FoldingRow({
    className,
    ...props
}: Omit<ComponentProps<'div'>, 'ref'>) {
    const row = useFolding<HTMLDivElement>();

    return <div {...props} className={cn('flow-root', className)} ref={row} />;
}
