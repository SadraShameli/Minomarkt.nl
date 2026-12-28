import { PageType } from '@minomarkt/shared/values/measuring';
import { type RefObject, useEffect, useState } from 'react';

import { COUNT_COOKIE } from '~/features/cart/count-cookie';
import { readCookie } from '~/features/consent/choice';
import { currentPageType } from '~/features/measuring';
import {
    type Edges,
    followPage,
    onNextFrame,
    overlaps,
    partsOf,
    whenAtRest,
} from '~/lib/follow-page';

import { CONSENT_OPENER_MARK } from './texts';

const GAP = 12;

const FILLED_CART = /^[1-9]/;
const FILLED_BUTTON =
    '[data-slot="button"][data-size="default"]:is([data-variant="default"], [data-variant="dark"])';
const MAIN_ACTIONS = `main ${FILLED_BUTTON}`;
const FIELDS = 'main form :is(input, select, textarea)';
const TITLES = `main :is(h1, h2), ${MAIN_ACTIONS}`;
const WINDOWS =
    '[role="dialog"][data-open], [role="alertdialog"][data-open], header [aria-expanded="true"]';
const TWINS = `[${CONSENT_OPENER_MARK}], [data-consent-switches], footer`;
const CONTENTS = '[data-enter="contents"]';
const MOVES = [
    'animationend',
    'click',
    'resize',
    'scroll',
    'transitionend',
] as const;
const FOCUS_MOVES = ['focusin', 'focusout', 'scroll'] as const;
const FOCUSED = ':focus:not([tabindex="-1"])';
const BESIDE_QUERY = '(min-width: 1001px)';
const TURN_MS = 250;
const PATIENCE_MS = 3000;
const FIELDS_PASSED = 0.25;
const FAN = { across: 40, up: 62 } as const;

export interface Place {
    readonly isAside: boolean;
    readonly isBehindFocus: boolean;
    readonly isBesideOrder: boolean;
    readonly isShown: boolean;
}

export function standsBesideOrder(page: PageType, cookies: string): boolean {
    switch (page) {
        case PageType.Product:
        case PageType.Bundle: {
            return true;
        }
        case PageType.Cart:
        case PageType.Checkout: {
            return FILLED_CART.test(readCookie(cookies, COUNT_COOKIE) ?? '');
        }
        default: {
            return false;
        }
    }
}

function isSeen(element: Element): boolean {
    return element.checkVisibility({ visibilityProperty: true });
}

export function isWindowOpen(): boolean {
    return [...document.querySelectorAll(WINDOWS)].some(isSeen);
}

function isFixed(element: Element | null): boolean {
    return (
        element !== null &&
        (getComputedStyle(element).position === 'fixed' ||
            isFixed(element.parentElement))
    );
}

function partsUnder(edges: Edges, parts: string, gap: number): DOMRect[] {
    return partsOf(
        parts,
        (part, box) =>
            overlaps(edges, box, gap) && isSeen(part) && !isFixed(part),
    ).map((part) => part.getBoundingClientRect());
}

function coveredBy(notice: Element): DOMRect[] {
    const isAtFields =
        currentPageType() === PageType.Checkout &&
        window.scrollY < window.innerHeight * FIELDS_PASSED;
    return partsUnder(
        notice.getBoundingClientRect(),
        isAtFields ? `${MAIN_ACTIONS}, ${FIELDS}` : MAIN_ACTIONS,
        GAP,
    );
}

function isOnMainAction(notice: Element): boolean {
    return (
        window.scrollY < window.innerHeight &&
        !notice.contains(document.activeElement) &&
        coveredBy(notice).some(
            ({ top }) => top + window.scrollY < window.innerHeight,
        )
    );
}

function isOnFocus(notice: Element): boolean {
    const focused = document.querySelector(FOCUSED);
    return (
        focused !== null &&
        !notice.contains(focused) &&
        overlaps(
            notice.getBoundingClientRect(),
            focused.getBoundingClientRect(),
        )
    );
}

function isOnTitle(notice: Element): boolean {
    const { bottom, left, right, top } = notice.getBoundingClientRect();
    const fan = { bottom, left: left - FAN.across, right, top: top - FAN.up };
    return (
        window.scrollY === 0 &&
        document.documentElement.scrollHeight > window.innerHeight &&
        partsUnder(fan, TITLES, 0).length > 0
    );
}

export function followLayout(
    look: (lookAgain: () => void) => void,
): () => void {
    const { cancel, plan } = whenAtRest(() => look(plan));
    const stop = followPage({ hear: plan, moves: MOVES, seesLength: true });
    plan();
    return () => {
        stop();
        cancel();
    };
}

export function usePlace(
    notice: RefObject<HTMLElement | null>,
    opensAtOnce: boolean,
): Place {
    const [place, setPlace] = useState<Place>({
        isAside: false,
        isBehindFocus: false,
        isBesideOrder: false,
        isShown: opensAtOnce,
    });

    useEffect(() => {
        const startedAt = performance.now();
        let current: Place = {
            isAside: false,
            isBehindFocus: false,
            isBesideOrder: false,
            isShown: opensAtOnce,
        };
        let turn = 0;
        const change = (changed: Partial<Place>): void => {
            current = { ...current, ...changed };
            setPlace(current);
        };
        const turnToOrder = (): void => {
            if (!current.isShown || !window.matchMedia(BESIDE_QUERY).matches) {
                change({ isBesideOrder: true });
                return;
            }
            change({ isAside: true });
            turn = window.setTimeout(() => {
                turn = 0;
                change({ isAside: false, isBesideOrder: true });
            }, TURN_MS);
        };
        const stopFollowing = followLayout((lookAgain) => {
            const element = notice.current;
            if (element === null || turn !== 0) {
                lookAgain();
                return;
            }
            const isBeside = standsBesideOrder(
                currentPageType(),
                document.cookie,
            );
            if (isBeside && !current.isBesideOrder) {
                turnToOrder();
                lookAgain();
                return;
            }
            if (!isBeside && current.isBesideOrder) {
                change({ isBesideOrder: false });
            }
            if (current.isShown) {
                const isAside = isWindowOpen() || isOnMainAction(element);
                if (isAside !== current.isAside) {
                    change({ isAside });
                }
                return;
            }
            if (isWindowOpen() || coveredBy(element).length > 0) {
                return;
            }
            const isPatient = performance.now() - startedAt < PATIENCE_MS;
            if (isPatient && isOnTitle(element)) {
                lookAgain();
                return;
            }
            change({ isShown: true });
        });
        const isUnderFocus = (): boolean =>
            notice.current !== null && isOnFocus(notice.current);
        const returning = whenAtRest(() => {
            if (current.isBehindFocus && !isUnderFocus()) {
                change({ isBehindFocus: false });
            }
        });
        const seeing = onNextFrame(() => {
            if (!isUnderFocus()) {
                returning.plan();
            } else if (!current.isBehindFocus) {
                change({ isBehindFocus: true });
            }
        });
        const stopSeeing = followPage({
            hear: seeing.plan,
            moves: FOCUS_MOVES,
        });
        return () => {
            stopFollowing();
            stopSeeing();
            seeing.cancel();
            returning.cancel();
            window.clearTimeout(turn);
        };
    }, [notice, opensAtOnce]);

    return place;
}

export function isOpenerAside(opener: Element): boolean {
    const own = opener.getBoundingClientRect();
    const twinsInView = partsOf(
        TWINS,
        (twin, { bottom, top }) =>
            twin !== opener &&
            isSeen(twin) &&
            bottom > 0 &&
            top < window.innerHeight,
    );
    return (
        twinsInView.length > 0 ||
        partsOf(CONTENTS, (part, box) => isSeen(part) && overlaps(own, box))
            .length > 0
    );
}
