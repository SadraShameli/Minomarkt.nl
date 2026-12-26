'use client';

import { useRouter } from 'next/navigation';
import {
    type ComponentProps,
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useOptimistic,
    useRef,
    useState,
    useTransition,
} from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { cn } from '~/lib/utils';

export const ListStep = {
    New: 'new',
    Same: 'same',
} as const;

export type ListStep = (typeof ListStep)[keyof typeof ListStep];

const LONGEST_WAIT = 20_000;
const NO_INTERNET = 'Er is geen internet. Probeer het zo nog eens.';
const TOO_LONG =
    'Dit duurt te lang. Controleer je internet en probeer het opnieuw.';

const RESULTS = '[data-slot=list-results]';
const FIRST_RESULT = 'a[href]:not([tabindex="-1"]), button';
const FIRST_CHOICE = '[data-slot=list-choice][href]';

interface ListState {
    readonly asked: string | null;
    readonly clear: (address: string) => void;
    readonly isWaiting: boolean;
    readonly move: (address: string, step: ListStep) => void;
    readonly problem: string | null;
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

export function List({ children, className, ...props }: ComponentProps<'div'>) {
    const router = useRouter();
    const root = useRef<HTMLDivElement>(null);
    const owesStep = useRef(false);
    const turnsPage = useRef(false);
    const [isMoving, startMoving] = useTransition();
    const [asked, setAsked] = useOptimistic<string | null>(null);
    const [isTyping, setTyping] = useState(false);
    const [isOffline, setOffline] = useState(false);
    const [isLate, setLate] = useState(false);
    const isGivenUp = isOffline || (isMoving && isLate);

    const move = (address: string, step: ListStep) => {
        if (!navigator.onLine) {
            setOffline(true);
            return;
        }
        setOffline(false);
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
            turnsPage.current = false;
            move(address, ListStep.New);
            root.current
                ?.querySelector<HTMLElement>(FIRST_CHOICE)
                ?.focus({ preventScroll: true });
        },
        isWaiting: !isGivenUp && (isMoving || isTyping),
        move: (address, step) => {
            turnsPage.current = false;
            move(address, step);
        },
        problem: isOffline ? NO_INTERNET : isGivenUp ? TOO_LONG : null,
        setTyping,
        turnTo: (address) => {
            turnsPage.current = true;
            move(address, ListStep.New);
        },
    };

    useEffect(() => {
        if (isMoving) {
            const timer = window.setTimeout(
                () => setLate(true),
                LONGEST_WAIT,
            );
            return () => window.clearTimeout(timer);
        }
        owesStep.current = false;
        if (turnsPage.current) {
            turnsPage.current = false;
            root.current?.scrollIntoView({
                behavior: hasReducedMotion() ? 'instant' : 'smooth',
                block: 'start',
            });
            root.current
                ?.querySelector(RESULTS)
                ?.querySelector<HTMLElement>(FIRST_RESULT)
                ?.focus({ preventScroll: true });
        }
        return undefined;
    }, [isMoving]);

    useEffect(() => {
        const forget = () => setOffline(false);
        window.addEventListener('popstate', forget);
        return () => window.removeEventListener('popstate', forget);
    }, []);

    return (
        <ListContext value={state}>
            <div
                className={cn('scroll-mt-[90px] desktop:scroll-mt-29', className)}
                data-slot="list"
                ref={root}
                {...props}
            >
                {children}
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
