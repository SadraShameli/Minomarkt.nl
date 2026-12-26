'use client';

import { useRouter } from 'next/navigation';
import { useOffline } from 'next/offline';
import {
    type ComponentProps,
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useEffectEvent,
    useOptimistic,
    useRef,
    useState,
    useTransition,
} from 'react';

import {
    MessageSource,
    MessageType,
    replaceMessages,
} from '~/components/messages';
import { hasReducedMotion } from '~/components/motion/reduced';
import { cn } from '~/lib/utils';

export const ListStep = {
    New: 'new',
    Same: 'same',
} as const;

export type ListStep = (typeof ListStep)[keyof typeof ListStep];

const LONGEST_WAIT = 20_000;
const NO_INTERNET = 'Er is geen internet. Probeer het zo nog eens.';
const NOT_LOADED = 'De lijst kon niet worden geladen. Probeer het zo nog eens.';
const TOO_LONG =
    'Dit duurt te lang. Controleer je internet en probeer het opnieuw.';

const START = '[data-slot=list-start]';
const RESULTS = '[data-slot=list-results]';
const FIRST_RESULT = 'a[href]:not([tabindex="-1"]), button';
const FIRST_CHOICE = '[data-slot=list-choice][href]';

interface ListState {
    readonly asked: string | null;
    readonly clear: (address: string) => void;
    readonly isWaiting: boolean;
    readonly move: (address: string, step: ListStep) => void;
    readonly openResults: (address: string) => void;
    readonly setTyping: (isTyping: boolean) => void;
    readonly turnTo: (address: string) => void;
}

const ListContext = createContext<ListState | null>(null);

export function useList(): ListState {
    const list = useContext(ListContext);
    if (!list) {
        throw new Error('A part of a list stands outside List');
    }
    return list;
}

export function askedValue(
    asked: string | null,
    parameter: string,
): string | null {
    return asked === null
        ? null
        : (new URL(asked, window.location.href).searchParams.get(parameter) ??
              '');
}

function complain(text: string): void {
    replaceMessages(MessageSource.List, [{ kind: MessageType.Error, text }]);
}

export interface ListProps extends ComponentProps<'div'> {
    readonly hasFailed?: boolean;
}

export function List({
    children,
    className,
    hasFailed = false,
    ...props
}: ListProps) {
    const router = useRouter();
    const root = useRef<HTMLDivElement>(null);
    const owesStep = useRef(false);
    const opensResults = useRef(false);
    const turnsPage = useRef(false);
    const goodAddress = useRef<string | null>(null);
    const [isMoving, startMoving] = useTransition();
    const [asked, setAsked] = useOptimistic<string | null>(null);
    const [isTyping, setTyping] = useState(false);
    const [isLate, setLate] = useState(false);
    const [good, setGood] = useState(children);
    const isCutOff = useOffline() && isMoving;
    const isGivenUp = isMoving && (isLate || isCutOff);
    if (!hasFailed && good !== children) {
        setGood(children);
    }

    const move = (address: string, step: ListStep) => {
        if (!navigator.onLine) {
            complain(NO_INTERNET);
            return;
        }
        setLate(false);
        owesStep.current ||= step === ListStep.New;
        startMoving(() => {
            setAsked(address);
            if (owesStep.current) {
                router.push(address, { scroll: false });
            } else {
                router.replace(address, { scroll: false });
            }
        });
    };

    const state: ListState = {
        asked: isGivenUp ? null : asked,
        clear: (address) => {
            opensResults.current = false;
            turnsPage.current = false;
            move(address, ListStep.New);
            root.current
                ?.querySelector<HTMLElement>(FIRST_CHOICE)
                ?.focus({ preventScroll: true });
        },
        isWaiting: !isGivenUp && (isMoving || isTyping),
        move: (address, step) => {
            opensResults.current = false;
            turnsPage.current = false;
            move(address, step);
        },
        openResults: (address) => {
            opensResults.current = true;
            turnsPage.current = false;
            move(address, ListStep.New);
        },
        setTyping,
        turnTo: (address) => {
            opensResults.current = false;
            turnsPage.current = true;
            move(address, ListStep.New);
        },
    };

    const focusFirstResult = () => {
        [
            ...(root.current
                ?.querySelector(RESULTS)
                ?.querySelectorAll<HTMLElement>(FIRST_RESULT) ?? []),
        ]
            .find((result) => result.checkVisibility())
            ?.focus({ preventScroll: true });
    };

    const showStart = () => {
        (root.current?.querySelector(START) ?? root.current)?.scrollIntoView({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
            block: 'start',
        });
        focusFirstResult();
    };

    const settle = useEffectEvent(() => {
        const hasOpened = opensResults.current;
        const isTurned = turnsPage.current;
        opensResults.current = false;
        turnsPage.current = false;
        owesStep.current = false;
        if (hasFailed) {
            complain(NOT_LOADED);
            if (goodAddress.current !== null) {
                window.history.replaceState(null, '', goodAddress.current);
            }
            return;
        }
        goodAddress.current = window.location.href;
        replaceMessages(MessageSource.List, []);
        if (isTurned) {
            showStart();
        } else if (hasOpened) {
            focusFirstResult();
        }
    });

    useEffect(() => {
        if (!isMoving) {
            settle();
            return undefined;
        }
        const timer = window.setTimeout(() => {
            setLate(true);
            complain(TOO_LONG);
        }, LONGEST_WAIT);
        return () => window.clearTimeout(timer);
    }, [isMoving]);

    useEffect(() => {
        if (isCutOff) {
            complain(NO_INTERNET);
        }
    }, [isCutOff]);

    return (
        <ListContext value={state}>
            <div
                className={cn('scroll-mt-[90px] desktop:scroll-mt-29', className)}
                data-slot="list"
                ref={root}
                {...props}
            >
                {hasFailed ? good : children}
            </div>
        </ListContext>
    );
}

export const WAITING_FADE =
    'transition-opacity duration-380 aria-busy:opacity-50 aria-busy:duration-180';

export function ListResults({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    const { isWaiting } = useList();

    return (
        <div
            aria-busy={isWaiting}
            className={cn(WAITING_FADE, className)}
            data-slot="list-results"
        >
            {children}
        </div>
    );
}
