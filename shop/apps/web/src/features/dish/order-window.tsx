'use client';

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import {
    createContext,
    type ReactNode,
    type RefObject,
    Suspense,
    useContext,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { Dialog, DialogContent, DialogFooter } from '~/components/ui/dialog';
import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { longestWord } from '~/lib/longest-word';
import { cn } from '~/lib/utils';

import { WindowSkeleton } from './window-skeleton';

export const OPENER_MARK = 'data-order-opener';

export const WindowSide = {
    Photo: 'photo',
    Steps: 'steps',
} as const;

export type WindowSide = (typeof WindowSide)[keyof typeof WindowSide];

const DESKTOP = '(min-width: 801px)';
const ZOOMED_IN = 1.01;

const SCROLLED_LINE =
    'after:absolute after:-bottom-0.5 after:hidden after:h-0.5 after:bg-primary-100 after:opacity-0 after:animate-out after:fade-out-100 after:fill-mode-both after:[animation-range:0_12px] after:[animation-timeline:scroll()] supports-[animation-timeline:scroll()]:after:block';

interface OpenedFrom {
    readonly id: string | null;
    readonly place: number;
}

interface WindowStart {
    readonly focusWhenStarted: () => void;
    readonly title: RefObject<HTMLHeadingElement | null>;
}

interface OrderWindowProps {
    readonly children: ReactNode;
    readonly isOpen: boolean;
    readonly onClose: () => void;
    readonly opener: HTMLElement | null;
    readonly startAt?: RefObject<HTMLElement | null>;
}

interface OrderWindowLayoutProps {
    readonly children: ReactNode;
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

const WindowStartContext = createContext<WindowStart | null>(null);

function followWidth(tell: () => void): () => void {
    const query = window.matchMedia(DESKTOP);
    query.addEventListener('change', tell);
    return () => {
        query.removeEventListener('change', tell);
    };
}

function useDesktopAtOpening(isOpen: boolean): boolean {
    const isDesktop = useSyncExternalStore(
        followWidth,
        () => window.matchMedia(DESKTOP).matches,
        () => true,
    );
    const [kept, setKept] = useState(isDesktop);

    if (!isOpen && kept !== isDesktop) {
        setKept(isDesktop);
    }

    return kept;
}

function useRoomAroundKeyboard(isOpen: boolean): MotionStyle {
    const [room, setRoom] = useState({ above: 0, below: 0 });

    useEffect(() => {
        const view = window.visualViewport;
        if (!isOpen || !view) {
            return undefined;
        }
        const follow = (): void => {
            if (view.scale > ZOOMED_IN) {
                return;
            }
            const above = Math.max(0, view.offsetTop);
            setRoom({
                above,
                below: Math.max(0, window.innerHeight - view.height - above),
            });
        };
        follow();
        view.addEventListener('resize', follow);
        view.addEventListener('scroll', follow);
        return () => {
            view.removeEventListener('resize', follow);
            view.removeEventListener('scroll', follow);
        };
    }, [isOpen]);

    return {
        '--room-above': `${room.above}px`,
        '--room-below': `${room.below}px`,
    };
}

function openersOnPage(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>(`[${OPENER_MARK}]`)];
}

function canHaveFocus(element: HTMLElement): boolean {
    return (
        element.isConnected &&
        !element.matches(':disabled') &&
        element.checkVisibility({ visibilityProperty: true })
    );
}

export function focusAfterClosing(
    opener: HTMLElement | null,
    { id, place }: OpenedFrom,
): HTMLElement | null {
    const openers = openersOnPage();
    const nearestFirst = openers
        .map((element, index) => ({
            distance: Math.abs(index - place),
            element,
        }))
        .toSorted((one, other) => one.distance - other.distance)
        .map(({ element }) => element);
    const ofSameDish = nearestFirst.filter(
        (element) => id !== null && element.getAttribute(OPENER_MARK) === id,
    );
    return (
        [
            ...(opener ? [opener] : []),
            ...ofSameDish,
            ...nearestFirst,
        ].find(canHaveFocus) ?? document.querySelector<HTMLElement>('main')
    );
}

export function OrderWindow({
    children,
    isOpen,
    onClose,
    opener,
    startAt,
}: OrderWindowProps) {
    const isDesktop = useDesktopAtOpening(isOpen);
    const room = useRoomAroundKeyboard(isOpen && isDesktop);
    const title = useRef<HTMLHeadingElement>(null);
    const hasStarted = useRef(false);
    const openedFrom = useRef<OpenedFrom>({ id: null, place: 0 });

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }
        openedFrom.current = {
            id: opener?.getAttribute(OPENER_MARK) ?? null,
            place: opener ? openersOnPage().indexOf(opener) : 0,
        };
        return () => {
            hasStarted.current = false;
        };
    }, [isOpen, opener]);

    const startOf = (): HTMLElement | null =>
        startAt?.current ?? title.current;

    const root = {
        onOpenChange: (willOpen: boolean): void => {
            if (!willOpen) {
                onClose();
            }
        },
        open: isOpen,
    };
    const focus = {
        finalFocus: () => focusAfterClosing(opener, openedFrom.current),
        initialFocus: () => {
            hasStarted.current = true;
            return startOf();
        },
    };
    const content = (
        <WindowStartContext
            value={{
                focusWhenStarted: () => {
                    if (hasStarted.current) {
                        startOf()?.focus();
                    }
                },
                title,
            }}
        >
            <Suspense fallback={<WindowSkeleton />}>{children}</Suspense>
        </WindowStartContext>
    );

    return isDesktop ? (
        <Dialog {...root}>
            <DialogContent
                {...focus}
                className="top-(--room-above) bottom-(--room-below) max-h-[calc(100dvh-var(--room-above)-var(--room-below)-2*var(--window-edge))] desktop:max-h-[min(780px,calc(100dvh-var(--room-above)-var(--room-below)-2*var(--window-edge)))]"
                style={room}
            >
                {content}
            </DialogContent>
        </Dialog>
    ) : (
        <Drawer {...root}>
            <DrawerContent
                {...focus}
                className="desktop:data-[swipe-axis=y]:mx-auto desktop:data-[swipe-axis=y]:[--drawer-content-width:min(calc(100%-20px),1120px)]"
            >
                {content}
            </DrawerContent>
        </Drawer>
    );
}

export function OrderWindowLayout({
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
            className="flex min-h-0 flex-auto flex-col [--window-pad:16px] [--window-thumb:clamp(62px,21.5vw,96px)] motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in max-[350px]:[--window-thumb:56px] desktop:grid desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] desktop:grid-rows-[minmax(0,1fr)_auto] desktop:[--window-pad:36px] narrow:[--window-pad:24px]"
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
                        'min-w-0 px-(--window-pad) pb-space-28 desktop:min-h-0 desktop:scroll-pt-[120px] desktop:scroll-pb-14 desktop:overflow-x-hidden desktop:overflow-y-auto desktop:overscroll-contain desktop:[scrollbar-gutter:stable_both-edges]',
                        hasPhoto &&
                            'desktop:flex desktop:flex-col desktop:justify-center-safe desktop:*:flex-none',
                    )}
                >
                    {children}
                </div>
            </div>
            <DialogFooter className="[--stepper-size:48px] max-[380px]:[--stepper-number:28px] desktop:overflow-hidden desktop:[--stepper-size:60px] desktop:[scrollbar-gutter:stable_both-edges] narrow:[--stepper-size:52px]">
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
                '@container sticky top-0 z-2 -mx-(--window-pad) grid items-center gap-3.5 bg-white py-3 pr-[66px] pl-(--window-pad) after:inset-x-0 desktop:mx-0 desktop:min-h-[92px] desktop:pt-(--window-pad) desktop:pr-space-72 desktop:pb-space-16 desktop:pl-0 desktop:after:-inset-x-(--window-pad) low:pt-6',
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
        '--longest-word': String(longestWord(children)),
    };

    useEffect(() => {
        focusOnce.current();
    }, []);

    return (
        <DialogPrimitive.Title
            className={cn(
                'fit-words leading-none font-extrabold tracking-[-0.03em] text-balance wrap-break-word hyphens-manual outline-none [--fit-room:var(--title-room)] [--fit-size:clamp(22px,7vw,28px)] desktop:leading-[0.96] desktop:[--fit-room:100cqi] desktop:[--fit-size:var(--text-44)] narrow:[--fit-size:36px]',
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
