'use client';

import {
    type ReactNode,
    type RefObject,
    Suspense,
    useDeferredValue,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { isFocusElsewhere } from '~/lib/focus-elsewhere';
import { followKeyboard, keyboardHeight, ZOOMED_IN } from '~/lib/follow-page';
import { isVisible } from '~/lib/is-shown';

import { OPENER_MARK } from './open-window';
import { WindowStartContext } from './window-layout';
import { WindowSkeleton } from './window-skeleton';

const OPENER = `[${OPENER_MARK}]`;
const DESKTOP = '(min-width: 801px)';

interface OpenedFrom {
    readonly id: string | null;
    readonly place: number;
}

interface OrderWindowProps {
    readonly children: ReactNode;
    readonly isOpen: boolean;
    readonly onClose: () => void;
    readonly opener: HTMLElement | null;
    readonly startAt?: RefObject<HTMLElement | null> | undefined;
}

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

    useEffect(
        () =>
            isOpen
                ? followKeyboard(() => {
                      const view = window.visualViewport;
                      if (view && view.scale <= ZOOMED_IN) {
                          setRoom({
                              above: Math.max(0, view.offsetTop),
                              below: keyboardHeight(),
                          });
                      }
                  })
                : undefined,
        [isOpen],
    );

    return {
        '--room-above': `${room.above}px`,
        '--room-below': `${room.below}px`,
    };
}

function openersOnPage(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>(OPENER)];
}

function canHaveFocus(element: HTMLElement): boolean {
    return (
        element.isConnected &&
        !element.matches(':disabled') &&
        isVisible(element)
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
        [...(opener ? [opener] : []), ...ofSameDish, ...nearestFirst].find(
            canHaveFocus,
        ) ?? document.querySelector<HTMLElement>('main')
    );
}

export function OrderWindow({
    children,
    isOpen: isWanted,
    onClose,
    opener,
    startAt,
}: OrderWindowProps) {
    const isMounted = useDeferredValue(true, false);
    const isOpen = isMounted && isWanted;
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

    const startOf = (): HTMLElement | null => startAt?.current ?? title.current;

    const root = {
        onOpenChange: (willOpen: boolean): void => {
            if (!willOpen) {
                onClose();
            }
        },
        open: isOpen,
    };
    const focus = {
        finalFocus: () =>
            !isFocusElsewhere() &&
            focusAfterClosing(opener, openedFrom.current),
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
            <Suspense fallback={<WindowSkeleton />}>
                {children ?? <WindowSkeleton />}
            </Suspense>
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
