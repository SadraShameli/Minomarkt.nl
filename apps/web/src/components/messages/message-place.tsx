'use client';

import {
    type ComponentProps,
    type CSSProperties,
    type FocusEvent,
    type KeyboardEvent,
    type PointerEvent,
    type RefObject,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { Icon, IconName } from '~/components/icons';
import { ButtonLink } from '~/components/page/button-link';
import { Button } from '~/components/ui/button';
import {
    Toast,
    ToastAction,
    toastActionLook,
    ToastClose,
    ToastContent,
    ToastMark,
    ToastPortal,
    ToastProvider,
    ToastTitle,
    ToastViewport,
    useToastManager,
} from '~/components/ui/toast';
import { cn } from '~/lib/utils';

import {
    closeConfirmations,
    connectMessages,
    type MessageData,
    messageManager,
    MessageType,
    MOST_MESSAGES,
} from './messages';
import {
    floorClearOfControls,
    floorOfBars,
    measureRoom,
    openWindow,
} from './place';
import { OPEN_STACK_GAP, STACK_POSES } from './stack';

type StandingToast = ReturnType<
    typeof useToastManager<MessageData>
>['toasts'][number];

interface Host {
    readonly element: HTMLElement | null;
    readonly visit: number;
}

interface MessagePlaceStyle extends CSSProperties {
    '--stack-tint'?: number;
    '--stack-turn'?: string;
    '--stack-x'?: string;
    '--stack-y'?: string;
    '--messages-floor'?: string;
}

const MARKS = {
    [MessageType.Error]: IconName.Alert,
    [MessageType.Info]: IconName.Info,
    [MessageType.Success]: IconName.Check,
} as const;

const SHARED_FLOOR = '--toast-floor';
const SHORTEST_MS = 1200;
const KEPT_WHILE_LEAVING = 2 * MOST_MESSAGES;
const LAYOUT_MOVES = [
    'animationend',
    'click',
    'focusin',
    'focusout',
    'resize',
    'scroll',
    'transitionend',
] as const;

function useHost(isUsed: boolean): Host {
    const [host, setHost] = useState<Host>({ element: null, visit: 0 });
    const moveTo = useEffectEvent((element: HTMLElement | null) => {
        if (element !== host.element) {
            setHost({ element, visit: host.visit + 1 });
        }

        return element !== host.element;
    });

    useLayoutEffect(() => {
        if (!isUsed) {
            moveTo(null);
            return undefined;
        }
        moveTo(openWindow());
        const windows = new MutationObserver(() => {
            const element = openWindow();
            if (moveTo(element) && element) {
                closeConfirmations();
            }
        });
        windows.observe(document.body, {
            attributeFilter: ['data-open'],
            childList: true,
            subtree: true,
        });

        return () => windows.disconnect();
    }, [isUsed]);

    return host;
}

function followLayout(plan: () => void): () => void {
    const moves = new AbortController();
    const options = { capture: true, passive: true, signal: moves.signal };
    LAYOUT_MOVES.forEach((type) =>
        window.addEventListener(type, plan, options),
    );
    window.visualViewport?.addEventListener('resize', plan, options);

    return () => moves.abort();
}

function useSharedFloor(own: RefObject<HTMLElement | null>): void {
    useEffect(() => {
        const { style } = document.documentElement;
        let frame = 0;
        const write = () => {
            frame = 0;
            if (own.current) {
                style.setProperty(
                    SHARED_FLOOR,
                    `${floorOfBars(own.current)}px`,
                );
            }
        };
        const plan = () => {
            frame ||= window.requestAnimationFrame(write);
        };
        plan();
        const stop = followLayout(plan);

        return () => {
            stop();
            window.cancelAnimationFrame(frame);
            style.removeProperty(SHARED_FLOOR);
        };
    }, [own]);
}

function usePageHidden(): boolean {
    const [isHidden, setIsHidden] = useState(false);

    useEffect(() => {
        const follow = () => setIsHidden(document.hidden);
        follow();
        document.addEventListener('visibilitychange', follow);

        return () => document.removeEventListener('visibilitychange', follow);
    }, []);

    return isHidden;
}

function useLeaving(
    toast: StandingToast,
    isRunning: boolean,
    close: (id: string) => void,
): void {
    const leavesAfter = toast.data?.leavesAfter ?? 0;
    const left = useRef(leavesAfter);
    const leave = useEffectEvent(() => close(toast.id));

    useEffect(() => {
        if (!isRunning || leavesAfter === 0) {
            return undefined;
        }
        const startedAt = performance.now();
        const timer = window.setTimeout(
            () => leave(),
            Math.max(left.current, SHORTEST_MS),
        );

        return () => {
            window.clearTimeout(timer);
            left.current -= performance.now() - startedAt;
        };
    }, [isRunning, leavesAfter]);
}

interface MessageProps {
    readonly canSwipe: boolean;
    readonly index: number;
    readonly isHeld: boolean;
    readonly isOpen: boolean;
    readonly lift: number;
    readonly toast: StandingToast;
}

function Message({
    canSwipe,
    index,
    isHeld,
    isOpen,
    lift,
    toast,
}: MessageProps) {
    const { close } = useToastManager();
    const [isSeen, setIsSeen] = useState(false);
    if (!isSeen && (isOpen || index === 0)) {
        setIsSeen(true);
    }
    useLeaving(toast, isSeen && !isHeld, close);
    const { data, type } = toast;
    const pose = STACK_POSES[Math.min(index, STACK_POSES.length - 1)];
    const isBehind = !isOpen && index > 0;
    const mark = Object.values(MessageType).find((kind) => kind === type);
    const style: MessagePlaceStyle = isOpen
        ? { '--stack-y': `${-lift}px` }
        : {
              '--stack-tint': pose?.tint,
              '--stack-turn': `${pose?.turn}deg`,
              '--stack-x': `${pose?.x}px`,
              '--stack-y': `${pose?.y}px`,
          };

    return (
        <Toast
            className={cn(
                isOpen && 'h-(--toast-height)',
                index >= STACK_POSES.length && !isOpen && 'opacity-0',
            )}
            inert={isBehind}
            style={style}
            swipeDirection={canSwipe ? ['left', 'right'] : []}
            toast={toast}
        >
            <ToastContent className={cn(isBehind && 'opacity-0')}>
                {data?.photo ? (
                    <div className="size-size-52 shrink-0 overflow-clip rounded-corner-14 [&_img]:size-full [&_img]:object-cover">
                        {data.photo}
                    </div>
                ) : (
                    <ToastMark>
                        <Icon name={MARKS[mark ?? MessageType.Info]} />
                    </ToastMark>
                )}
                <div className="min-w-0 flex-1">
                    <ToastTitle>
                        {data?.lines.map((line) => (
                            <p key={line}>{line}</p>
                        ))}
                    </ToastTitle>
                    {data?.link && (
                        <ButtonLink
                            as="a"
                            className={toastActionLook}
                            data-slot="toast-action"
                            href={data.link.address}
                            size="link"
                            variant="link"
                        >
                            <span className="link-line">{data.link.text}</span>
                            <Icon name={IconName.Arrow} />
                        </ButtonLink>
                    )}
                    {data?.action && (
                        <ToastAction onClick={data.action.run}>
                            <span className="link-line">
                                {data.action.text}
                            </span>
                        </ToastAction>
                    )}
                </div>
                <ToastClose />
            </ToastContent>
        </Toast>
    );
}

interface StackProps extends ComponentProps<'div'> {
    readonly host: HTMLElement | null;
    readonly isExpanded: boolean;
    readonly own: RefObject<HTMLDivElement | null>;
}

function MessageStack({
    children,
    className,
    host,
    isExpanded,
    own,
    style,
    ...props
}: StackProps) {
    const { close, toasts } = useToastManager<MessageData>();
    const [isFolded, setIsFolded] = useState(false);
    const [place, setPlace] = useState({
        floor: 0,
        glides: false,
        height: 0,
    });
    const scroller = useRef<HTMLDivElement>(null);
    const lift = useRef<null | number>(null);
    const hasStood = useRef(false);
    const wasOpenAtPress = useRef(false);
    const isPageHidden = usePageHidden();
    const active = toasts.filter(
        ({ transitionStatus }) => transitionStatus !== 'ending',
    );
    if (isFolded && !isExpanded) {
        setIsFolded(false);
    }
    const isOpen = isExpanded && !isFolded && active.length > 1;
    const frontHeight = active[0]?.height ?? 0;
    const lifts = active.map((_, index) =>
        active
            .slice(0, index)
            .reduce((sum, { height = 0 }) => sum + height + OPEN_STACK_GAP, 0),
    );
    const fullHeight = isOpen
        ? (lifts.at(-1) ?? 0) + (active.at(-1)?.height ?? 0)
        : frontHeight;
    const closedHeight =
        frontHeight -
        (STACK_POSES[Math.min(active.length, STACK_POSES.length) - 1]?.y ?? 0);
    const scrolls = place.height > 0 && fullHeight > place.height;
    const isStanding = frontHeight > 0;
    const isUsed = toasts.length > 0;

    const settle = useEffectEvent(() => {
        const element = own.current;
        if (!element || !isStanding) {
            return;
        }
        const measured = { height: closedHeight, host, own: element };
        if (lift.current === null) {
            const { floor } = measureRoom({ ...measured, lift: 0 });
            lift.current = host
                ? 0
                : floorClearOfControls(element, closedHeight, floor);
        }
        const next = measureRoom({ ...measured, lift: lift.current });
        if (next.floor !== place.floor || next.height !== place.height) {
            setPlace({ ...next, glides: hasStood.current });
        }
    });

    useLayoutEffect(() => {
        if (!isStanding) {
            lift.current = null;
            hasStood.current = false;
            return undefined;
        }
        settle();
        let frame = window.requestAnimationFrame(() => {
            hasStood.current = true;
        });
        const plan = () => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(() => {
                hasStood.current = true;
                settle();
            });
        };
        const stop = followLayout(plan);

        return () => {
            stop();
            window.cancelAnimationFrame(frame);
        };
    }, [isStanding]);

    useLayoutEffect(() => settle(), [closedHeight]);

    useEffect(() => {
        const element = own.current;
        if (isUsed) {
            element?.showPopover();
            settle();
        } else {
            element?.hidePopover();
        }
    }, [isUsed, own]);

    useLayoutEffect(() => {
        const element = scroller.current;
        if (scrolls && element) {
            element.scrollTop = element.scrollHeight;
        }
    }, [scrolls]);

    const placeStyle: MessagePlaceStyle = {
        ...style,
        '--messages-floor': `${place.floor}px`,
    };

    function closeFront(event: KeyboardEvent) {
        const [front] = active;
        if (event.key === 'Escape' && front) {
            event.preventDefault();
            event.stopPropagation();
            close(front.id);
        }
    }

    function unfold({ relatedTarget, target }: FocusEvent) {
        if (
            target.matches(':focus-visible') &&
            !own.current?.contains(relatedTarget)
        ) {
            setIsFolded(false);
        }
    }

    function rememberOpen(event: PointerEvent) {
        wasOpenAtPress.current = isOpen && event.pointerType !== 'mouse';
    }

    return (
        <div
            {...props}
            className={cn(
                className,
                place.glides &&
                    'motion-safe:transition-[bottom] motion-safe:duration-400 motion-safe:ease-soft',
                host && 'motion-safe:animate-in motion-safe:fade-in',
            )}
            data-messages={isUsed ? '' : undefined}
            onFocusCapture={unfold}
            onKeyDownCapture={closeFront}
            onPointerDownCapture={rememberOpen}
            popover="manual"
            style={placeStyle}
        >
            <div
                className={cn(
                    scrolls &&
                        'pointer-events-auto -mx-space-16 no-scrollbar max-h-(--toast-room) overflow-x-hidden overflow-y-auto overscroll-contain px-space-16',
                )}
                ref={scroller}
                style={{ '--toast-room': `${place.height}px` } as CSSProperties}
            >
                <div
                    className="relative h-(--messages-height)"
                    style={
                        {
                            '--messages-height': `${fullHeight}px`,
                        } as CSSProperties
                    }
                >
                    {children}
                    {toasts.map((toast) => {
                        const index = Math.max(0, active.indexOf(toast));

                        return (
                            <Message
                                canSwipe={!scrolls}
                                index={index}
                                isHeld={isExpanded || isPageHidden}
                                isOpen={isOpen}
                                key={toast.id}
                                lift={lifts[index] ?? 0}
                                toast={toast}
                            />
                        );
                    })}
                </div>
            </div>
            {active.length > 1 && (
                <Button
                    aria-expanded={isOpen}
                    aria-label={
                        isOpen
                            ? 'Meldingen inklappen'
                            : `Alle ${active.length} meldingen tonen`
                    }
                    className="pointer-events-auto absolute bottom-0 -left-1.75 z-20 h-size-28 min-w-size-28 translate-y-(--count-y) px-2 text-16 tabular-nums shadow-float after:absolute after:-inset-2 motion-safe:transition-[translate] motion-safe:duration-420 motion-safe:ease-soft"
                    onClick={({ detail }) =>
                        setIsFolded(
                            detail === 0 ? !isFolded : wasOpenAtPress.current,
                        )
                    }
                    style={
                        {
                            '--count-y': `${15 - Math.min(fullHeight, place.height || fullHeight)}px`,
                        } as CSSProperties
                    }
                    variant={
                        active[0]?.type === MessageType.Error && !isOpen
                            ? 'dark'
                            : 'outline'
                    }
                >
                    {active.length}
                </Button>
            )}
        </div>
    );
}

function Messages() {
    const { toasts } = useToastManager<MessageData>();
    const { element: host, visit } = useHost(toasts.length > 0);
    const own = useRef<HTMLDivElement>(null);
    useSharedFloor(own);

    return (
        <ToastPortal container={host ?? undefined} key={visit}>
            <ToastViewport
                ref={own}
                render={(props, { expanded }) => (
                    <MessageStack
                        {...props}
                        host={host}
                        isExpanded={expanded}
                        own={own}
                    />
                )}
            />
        </ToastPortal>
    );
}

export function MessagePlace() {
    useEffect(() => connectMessages(), []);

    return (
        <ToastProvider
            limit={KEPT_WHILE_LEAVING}
            timeout={0}
            toastManager={messageManager}
        >
            <Messages />
        </ToastProvider>
    );
}
