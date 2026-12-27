'use client';

import {
    type ComponentProps,
    type CSSProperties,
    type RefObject,
    useEffect,
    useRef,
    useState,
} from 'react';

import { keyboardHeight } from '~/components/messages/place';
import { Reveal } from '~/components/motion/reveal';
import { cn } from '~/lib/utils';

import { useFooterEdge } from './footer-edge';
import type { BarEdge } from './use-bar-room';

const ENTER_RATIO = 0.3;
const ENTER_DEPTH = 80;
const ENTER_LIMIT = 0.94;
const PAGE_END = 2;
const COMES_UP =
    'unrevealed:*:translate-y-3 unrevealed:*:opacity-0 revealing:*:transition-[opacity,translate] revealing:*:duration-600 revealing:*:ease-soft';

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

function FooterReveal(props: ComponentProps<typeof Reveal>) {
    const part = useRef<HTMLDivElement>(null);

    return <Reveal {...props} isRevealed={useUncovered(part)} ref={part} />;
}

export function FooterGroup({
    className,
    ...props
}: ComponentProps<typeof Reveal>) {
    return <FooterReveal className={cn(COMES_UP, className)} {...props} />;
}

export function FooterLine() {
    return (
        <FooterReveal className="pointer-events-none relative z-1 col-span-full row-start-4 before:absolute before:inset-0 before:origin-left before:bg-current/32 desktop:-z-1 unrevealed:before:scale-x-0 revealing:before:transition-[scale] revealing:before:duration-1200 revealing:before:ease-soft" />
    );
}

export function FooterLogo({ className, ...props }: ComponentProps<'div'>) {
    return (
        <FooterReveal
            className={cn(
                'unrevealed:opacity-0 revealing:transition-opacity revealing:duration-500',
                className,
            )}
            {...props}
        />
    );
}

export function KeyboardRoom() {
    const [height, setHeight] = useState(0);

    useEffect(() => {
        const view = window.visualViewport;
        if (!view) {
            return undefined;
        }
        const follow = () => setHeight(keyboardHeight());
        view.addEventListener('resize', follow);

        return () => view.removeEventListener('resize', follow);
    }, []);

    return (
        <div
            aria-hidden
            className="hidden h-(--keyboard-room) in-[footer:has(input:focus)]:block"
            style={{ '--keyboard-room': `${height}px` } as CSSProperties}
        />
    );
}
