'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';
import { useLocale, useTranslations } from 'next-intl';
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

import { useShownMark } from '~/components/frame/use-shown-mark';
import {
    MessageSource,
    MessageType,
    replaceMessages,
} from '~/components/messages';
import { hasReducedMotion } from '~/components/motion/reduced';
import { useRouter } from '~/lib/i18n/navigation';
import { isShown } from '~/lib/is-shown';
import { cn } from '~/lib/utils';

export const ListStep = {
    New: 'new',
    Same: 'same',
} as const;

export type ListStep = (typeof ListStep)[keyof typeof ListStep];

const LONGEST_WAIT = 20_000;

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

function addressHere(address: string, locale: Locale): string | null {
    const { origin, pathname } = window.location;
    const {
        hash,
        origin: goal,
        pathname: path,
        search,
    } = new URL(address, origin);
    const written = localizedPath(path, locale);
    return goal === origin && decodeURI(written) === decodeURI(pathname)
        ? `${written}${search}${hash}`
        : null;
}

function complain(text: string): void {
    replaceMessages(MessageSource.List, [{ kind: MessageType.Error, text }]);
}

export interface AnsweredHere {
    readonly waitsFor: string | null;
}

export interface ListProps extends ComponentProps<'div'> {
    readonly answeredHere?: AnsweredHere;
    readonly hasFailed?: boolean;
    readonly isPanels?: boolean;
}

export function List({
    answeredHere,
    children,
    className,
    hasFailed = false,
    isPanels = false,
    ...props
}: ListProps) {
    const t = useTranslations('common.list');
    const faults = useTranslations('faults');
    const locale = useLocale();
    const router = useRouter();
    const root = useRef<HTMLDivElement>(null);
    useShownMark(root, 'data-panels-shown', isPanels ? '' : null);
    const owesStep = useRef(false);
    const opensResults = useRef(false);
    const hasOpenedResults = useRef(false);
    const turnsPage = useRef(false);
    const goodAddress = useRef<string | null>(null);
    const [isMoving, startMoving] = useTransition();
    const [asked, setAsked] = useOptimistic<string | null>(null);
    const [isTyping, setTyping] = useState(false);
    const [isLate, setLate] = useState(false);
    const [good, setGood] = useState(children);
    const waitsFor = answeredHere?.waitsFor ?? null;
    const isBusy = isMoving || waitsFor !== null;
    const isGivenUp = isBusy && isLate;
    if (!hasFailed && good !== children) {
        setGood(children);
    }

    const writeAddress = (address: string, written: string, step: ListStep) => {
        if (!isBusy && !hasFailed) {
            goodAddress.current = window.location.href;
        }
        setLate(false);
        startMoving(() => {
            setAsked(address);
            if (step === ListStep.New) {
                window.history.pushState(null, '', written);
            } else {
                window.history.replaceState(null, '', written);
            }
        });
    };

    const move = (address: string, step: ListStep) => {
        hasOpenedResults.current = false;
        const here = answeredHere ? addressHere(address, locale) : null;
        if (here !== null) {
            writeAddress(address, here, step);
            return;
        }
        if (!navigator.onLine) {
            complain(faults('noInternet'));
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
        asked: isGivenUp ? null : (asked ?? waitsFor),
        clear: (address) => {
            opensResults.current = false;
            turnsPage.current = false;
            move(address, ListStep.New);
            root.current
                ?.querySelector<HTMLElement>(FIRST_CHOICE)
                ?.focus({ preventScroll: true });
        },
        isWaiting: !isGivenUp && (isBusy || isTyping),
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
            .find(isShown)
            ?.focus({ preventScroll: true });
    };

    const showStart = () => {
        (root.current?.querySelector(START) ?? root.current)?.scrollIntoView({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
            block: 'start',
        });
        focusFirstResult();
    };

    const settle = useEffectEvent((address: string) => {
        const hasOpened = opensResults.current;
        const isTurned = turnsPage.current;
        opensResults.current = false;
        turnsPage.current = false;
        owesStep.current = false;
        if (hasFailed) {
            complain(navigator.onLine ? t('notLoaded') : faults('noInternet'));
            if (goodAddress.current !== null) {
                window.history.replaceState(null, '', goodAddress.current);
            }
            return;
        }
        goodAddress.current = address;
        replaceMessages(MessageSource.List, []);
        if (isTurned) {
            showStart();
        } else if (hasOpened) {
            hasOpenedResults.current = true;
            focusFirstResult();
        }
    });

    const followResults = useEffectEvent(() => {
        const isFocusLost =
            hasOpenedResults.current &&
            document.activeElement === document.body;
        if (!isBusy && (opensResults.current || isFocusLost)) {
            opensResults.current = false;
            hasOpenedResults.current = true;
            focusFirstResult();
        }
    });

    const giveUp = useEffectEvent(() => {
        setLate(true);
        complain(t('tooLong'));
    });

    const noteStart = useEffectEvent(() => {
        if (!hasFailed) {
            goodAddress.current = window.location.href;
        }
    });

    useEffect(() => {
        noteStart();
    }, []);

    useEffect(() => {
        followResults();
    }, [children]);

    useEffect(() => {
        if (!isBusy) {
            const { href } = window.location;
            const settling = window.setTimeout(() => settle(href), 0);
            return () => window.clearTimeout(settling);
        }
        const timer = window.setTimeout(() => giveUp(), LONGEST_WAIT);
        return () => window.clearTimeout(timer);
    }, [isBusy]);

    return (
        <ListContext value={state}>
            <div
                className={cn(
                    'scroll-mt-[90px] desktop:scroll-mt-29',
                    className,
                )}
                data-panels-shown={isPanels ? '' : undefined}
                data-slot={isPanels ? 'panels' : 'list'}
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

const LOWEST = '[--list-lowest:214px] desktop:[--list-lowest:302px]';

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
            className={cn(WAITING_FADE, LOWEST, className)}
            data-slot="list-results"
        >
            {children}
        </div>
    );
}
