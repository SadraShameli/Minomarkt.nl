'use client';

import {
    type ComponentProps,
    type CSSProperties,
    type RefObject,
    useEffect,
    useRef,
    useState,
} from 'react';

import { Enter } from '~/components/motion/enter';
import { followPage, keyboardHeight } from '~/lib/follow-page';
import { cn } from '~/lib/utils';

import { useFooterEdge } from './footer-edge';
import type { BarEdge } from './use-bar-room';

const ENTER_RATIO = 0.3;
const ENTER_DEPTH = 80;
const ENTER_LIMIT = 0.94;
const PAGE_END = 2;
const COMES_UP =
    'waiting:*:translate-y-3 waiting:*:opacity-0 entering:*:transition-[opacity,translate] entering:*:duration-600 entering:*:ease-soft';

function isUncovered(element: HTMLElement, { footerTop }: BarEdge): boolean {
    const { innerHeight, scrollY } = window;
    const isPageEnd =
        scrollY + innerHeight >=
        document.documentElement.scrollHeight - PAGE_END;
    const { bottom, height, top } = element.getBoundingClientRect();
    const depth = Math.min(height * ENTER_RATIO, ENTER_DEPTH);

    return (
        bottom - depth > footerTop() &&
        top + depth < innerHeight * (isPageEnd ? 1 : ENTER_LIMIT)
    );
}

function useUncovered(
    part: RefObject<HTMLElement | null>,
): boolean | undefined {
    const edge = useFooterEdge();
    const [hasShown, setHasShown] = useState(false);

    useEffect(() => {
        if (!edge || hasShown) {
            return undefined;
        }
        const look = () => {
            if (part.current && isUncovered(part.current, edge)) {
                setHasShown(true);
            }
        };
        const watching = new AbortController();
        const options = { passive: true, signal: watching.signal };
        window.addEventListener('scroll', look, options);
        window.addEventListener('resize', look, options);
        const frame = window.requestAnimationFrame(look);

        return () => {
            watching.abort();
            window.cancelAnimationFrame(frame);
        };
    }, [edge, hasShown, part]);

    return edge ? hasShown : undefined;
}

function FooterReveal(props: ComponentProps<typeof Enter>) {
    const part = useRef<HTMLDivElement>(null);

    return <Enter {...props} isRevealed={useUncovered(part)} ref={part} />;
}

export function FooterGroup({
    className,
    ...props
}: ComponentProps<typeof Enter>) {
    return <FooterReveal className={cn(COMES_UP, className)} {...props} />;
}

export function FooterLine() {
    return (
        <FooterReveal className="pointer-events-none relative z-1 col-span-full row-start-4 before:absolute before:inset-0 before:origin-left before:bg-current/32 desktop:-z-1 rtl:before:origin-right waiting:before:scale-x-0 entering:before:transition-[scale] entering:before:duration-1200 entering:before:ease-soft" />
    );
}

export function FooterLogo({ className, ...props }: ComponentProps<'div'>) {
    return (
        <FooterReveal
            className={cn(
                'entering:transition-opacity entering:duration-500',
                className,
            )}
            {...props}
        />
    );
}

export function KeyboardRoom() {
    const [height, setHeight] = useState(0);

    useEffect(
        () =>
            followPage({
                hear: () => setHeight(keyboardHeight()),
                moves: [],
                seesKeyboard: true,
            }),
        [],
    );

    return (
        <div
            aria-hidden
            className="hidden h-(--keyboard-room) in-[footer:has(input:focus)]:block"
            style={{ '--keyboard-room': `${height}px` } as CSSProperties}
        />
    );
}
