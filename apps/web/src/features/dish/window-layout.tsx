'use client';

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import {
    createContext,
    type ReactNode,
    type RefObject,
    useContext,
    useEffect,
    useRef,
} from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { measureTitle } from '~/components/page/title-measure';
import { DialogFooter } from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

export const WindowSide = {
    Photo: 'photo',
    Steps: 'steps',
} as const;

export type WindowSide = (typeof WindowSide)[keyof typeof WindowSide];

const SCROLLED_LINE =
    'after:absolute after:-bottom-0.5 after:hidden after:h-0.5 after:bg-primary-100 after:opacity-0 after:animate-out after:fade-out-100 after:fill-mode-both after:[animation-range:0_12px] after:[animation-timeline:scroll()] supports-[animation-timeline:scroll()]:after:block';

interface WindowStart {
    readonly focusWhenStarted: () => void;
    readonly title: RefObject<HTMLHeadingElement | null>;
}

interface OrderWindowLayoutProps {
    readonly children: ReactNode;
    readonly alsoFits?: readonly ReactNode[];
    readonly foot: ReactNode;
    readonly isWaiting?: boolean;
    readonly side: ReactNode;
    readonly sideKind: WindowSide;
}

interface OrderWindowHeadProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly smallPhoto?: ReactNode;
}

const BODY =
    'min-w-0 px-(--window-pad) pb-space-23-28 desktop:col-start-2 desktop:row-start-1 desktop:min-h-0 desktop:scroll-pt-[120px] desktop:scroll-pb-14 desktop:[scrollbar-gutter:stable_both-edges] desktop:overflow-x-hidden desktop:overflow-y-auto desktop:overscroll-contain';

export const WindowStartContext = createContext<WindowStart | null>(null);

export function OrderWindowLayout({
    alsoFits = [],
    children,
    foot,
    isWaiting = false,
    side,
    sideKind,
}: OrderWindowLayoutProps) {
    const hasPhoto = sideKind === WindowSide.Photo;

    return (
        <div
            aria-busy={isWaiting}
            className={cn(
                'flex min-h-0 flex-auto flex-col [--window-pad:16px] [--window-thumb:clamp(62px,21.5vw,96px)] motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in max-[350px]:[--window-thumb:56px] desktop:grid desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] desktop:grid-rows-[minmax(0,1fr)_auto] desktop:[--window-pad:36px] narrow:[--window-pad:24px]',
                alsoFits.length > 0 && 'max-desktop:h-dvh',
            )}
        >
            <div className="min-h-0 flex-auto scroll-pt-[120px] scroll-pb-14 overflow-x-hidden overflow-y-auto overscroll-contain desktop:contents">
                <div
                    className={cn(
                        'min-h-0 min-w-0 bg-primary-200 desktop:row-span-2',
                        hasPhoto
                            ? 'hidden desktop:grid desktop:grid-rows-[minmax(0,1fr)] desktop:place-items-center desktop:overflow-hidden desktop:p-(--window-pad)'
                            : 'contents desktop:flex desktop:flex-col desktop:overflow-x-hidden desktop:overflow-y-auto desktop:overscroll-contain desktop:px-7 desktop:pt-(--window-pad) desktop:pb-7',
                    )}
                >
                    {side}
                </div>
                <div
                    className={cn(
                        BODY,
                        hasPhoto &&
                            'desktop:flex desktop:flex-col desktop:justify-center-safe desktop:*:flex-none',
                    )}
                >
                    {children}
                </div>
                {alsoFits.map((other, place) => (
                    <div
                        aria-hidden
                        className={cn(BODY, 'invisible max-desktop:hidden')}
                        inert
                        key={place}
                    >
                        {other}
                    </div>
                ))}
            </div>
            <DialogFooter className="[--stepper-size:48px] max-[380px]:[--stepper-number:28px] desktop:[scrollbar-gutter:stable_both-edges] desktop:overflow-hidden desktop:[--stepper-size:60px] narrow:[--stepper-size:52px]">
                {foot}
            </DialogFooter>
        </div>
    );
}

export function OrderWindowHead({
    children,
    className,
    smallPhoto,
}: OrderWindowHeadProps) {
    return (
        <div
            className={cn(
                '@container sticky top-0 z-2 -mx-(--window-pad) grid items-center gap-3.5 bg-white py-3 ps-(--window-pad) pe-[66px] after:inset-x-0 desktop:mx-0 desktop:min-h-[92px] desktop:ps-0 desktop:pe-space-59-72 desktop:pt-(--window-pad) desktop:pb-space-14-16 desktop:after:-inset-x-(--window-pad) low:pt-6',
                smallPhoto
                    ? 'grid-cols-[var(--window-thumb)_minmax(0,1fr)] [--title-room:calc(100vw-36px-88px-var(--window-thumb))] desktop:grid-cols-[minmax(0,1fr)]'
                    : 'min-h-18 grid-cols-[minmax(0,1fr)] [--title-room:100cqi]',
                SCROLLED_LINE,
                className,
            )}
        >
            {smallPhoto && (
                <div className="relative aspect-square w-full overflow-clip rounded-[19px] [--wishlist-gap:4px] [--wishlist-size:28px] desktop:hidden">
                    {smallPhoto}
                </div>
            )}
            {children}
        </div>
    );
}

export function OrderWindowTitle({
    children,
    className,
}: {
    readonly children: string;
    readonly className?: string;
}) {
    const start = useContext(WindowStartContext);
    if (start === null) {
        throw new Error('OrderWindowTitle needs OrderWindow around it.');
    }
    const { focusWhenStarted, title } = start;
    const focusOnce = useRef(focusWhenStarted);
    const style: MotionStyle = {
        '--longest-word': String(measureTitle(children).longestWord),
    };

    useEffect(() => {
        focusOnce.current();
    }, []);

    return (
        <DialogPrimitive.Title
            className={cn(
                'fit-words leading-none font-extrabold tracking-[-0.03em] text-balance wrap-break-word hyphens-manual outline-none [--fit-room:var(--title-room)] [--fit-size:clamp(22px,7vw,28px)] desktop:leading-[0.96] desktop:[--fit-room:100cqi] desktop:[--fit-size:var(--text-37-44)] narrow:[--fit-size:36px]',
                className,
            )}
            ref={title}
            style={style}
            tabIndex={-1}
        >
            {children}
        </DialogPrimitive.Title>
    );
}
