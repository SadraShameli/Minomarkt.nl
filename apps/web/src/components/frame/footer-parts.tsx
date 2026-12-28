'use client';

import {
    type ComponentProps,
    type CSSProperties,
    useEffect,
    useState,
} from 'react';

import { Enter } from '~/components/motion/enter';
import { followPage, keyboardHeight } from '~/lib/follow-page';
import { cn } from '~/lib/utils';

const COMES_UP =
    'waiting:*:translate-y-3 waiting:*:opacity-0 entering:*:transition-[opacity,translate] entering:*:duration-600 entering:*:ease-soft';

export function FooterGroup({
    className,
    ...props
}: ComponentProps<typeof Enter>) {
    return <Enter className={cn(COMES_UP, className)} {...props} />;
}

export function FooterLine() {
    return (
        <Enter className="pointer-events-none relative z-1 col-span-full row-start-4 before:absolute before:inset-0 before:origin-left before:bg-primary-950 desktop:-z-1 rtl:before:origin-right waiting:before:scale-x-0 entering:before:transition-[scale] entering:before:duration-1200 entering:before:ease-soft" />
    );
}

export function FooterLogo({ className, ...props }: ComponentProps<'div'>) {
    return (
        <Enter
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
