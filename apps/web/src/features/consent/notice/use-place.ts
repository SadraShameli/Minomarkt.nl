import { PageType } from '@minomarkt/shared/shapes/measuring';
import { type RefObject, useEffect, useState } from 'react';

import { readCookie } from '~/features/consent/choice';
import { currentPageType } from '~/features/measuring';

import { CONSENT_OPENER_MARK } from './opener-mark';

const GAP = 12;

const CART_COOKIE = 'mino_cart_count';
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
const BESIDE_QUERY = '(min-width: 1001px)';
const REST_MS = 150;
const TURN_MS = 250;
const PATIENCE_MS = 3000;
const FIELDS_PASSED = 0.25;
const FAN = { across: 40, up: 62 } as const;

type Edges = Pick<DOMRect, 'bottom' | 'left' | 'right' | 'top'>;

export interface Place {
    readonly isAside: boolean;
    readonly isBesideOrder: boolean;
    readonly isShown: boolean;
}

export function overlaps(one: Edges, other: Edges, gap = 0): boolean {
    return (
        one.left < other.right + gap &&
        one.right > other.left - gap &&
        one.top < other.bottom + gap &&
        one.bottom > other.top - gap
    );
}

export function standsBesideOrder(page: PageType, cookies: string): boolean {
    switch (page) {
        case PageType.Product:
        case PageType.Bundle: {
            return true;
        }
        case PageType.Cart:
        case PageType.Checkout: {
            return FILLED_CART.test(readCookie(cookies, CART_COOKIE) ?? '');
        }
        default: {
            return false;
        }
    }
}

export function isWindowOpen(): boolean {
    return document.querySelector(WINDOWS) !== null;
}

function isSeen(element: Element): boolean {
    return element.checkVisibility({ visibilityProperty: true });
}

function isFixed(element: Element | null): boolean {
    return (
        element !== null &&
        (getComputedStyle(element).position === 'fixed' ||
            isFixed(element.parentElement))
    );
}

function partsUnder(edges: Edges, parts: string, gap: number): DOMRect[] {
    return [...document.querySelectorAll(parts)]
        .filter(
            (part) =>
                overlaps(edges, part.getBoundingClientRect(), gap) &&
                isSeen(part) &&
                !isFixed(part),
        )
        .map((part) => part.getBoundingClientRect());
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
    const ended = new AbortController();
    let rest = 0;
    const lookLater = (): void => {
        window.clearTimeout(rest);
        rest = window.setTimeout(() => look(lookLater), REST_MS);
    };
    for (const move of MOVES) {
        window.addEventListener(move, lookLater, {
            capture: true,
            passive: true,
            signal: ended.signal,
        });
    }
    const sizes = new ResizeObserver(lookLater);
    sizes.observe(document.body);
    lookLater();
    return () => {
        ended.abort();
        sizes.disconnect();
        window.clearTimeout(rest);
    };
}

export function usePlace(
    notice: RefObject<HTMLElement | null>,
    opensAtOnce: boolean,
): Place {
    const [place, setPlace] = useState<Place>({
        isAside: false,
        isBesideOrder: false,
        isShown: opensAtOnce,
    });

    useEffect(() => {
        const startedAt = performance.now();
        let current: Place = {
            isAside: false,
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
                const isAside = isOnMainAction(element);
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
        return () => {
            stopFollowing();
            window.clearTimeout(turn);
        };
    }, [notice, opensAtOnce]);

    return place;
}

export function isOpenerAside(opener: Element): boolean {
    const own = opener.getBoundingClientRect();
    const isTwinInView = [...document.querySelectorAll(TWINS)].some((twin) => {
        const { bottom, top } = twin.getBoundingClientRect();
        return (
            twin !== opener &&
            isSeen(twin) &&
            bottom > 0 &&
            top < window.innerHeight
        );
    });
    return (
        isTwinInView ||
        [...document.querySelectorAll(CONTENTS)].some(
            (part) =>
                isSeen(part) && overlaps(own, part.getBoundingClientRect()),
        )
    );
}
