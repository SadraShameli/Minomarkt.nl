'use client';

import {
    type RefObject,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { PanelTone } from '~/components/page/panels';
import { onNextFrame } from '~/lib/follow-page';
import { useIsMobile } from '~/lib/use-mobile';

import { CATEGORY_MARK, WHOLE_MARK } from './menu-category';

export const PANEL_MARK = 'data-menu-panel';
export const END_MARK = 'data-menu-end';
export const START_MARK = 'data-menu-start';

const ANCHOR_START = 'menu-';
const LONGEST_LANDING_MS = 1600;
const READING_DISTANCE = 140;
const FAR = 100_000;
const MIDDLE = '45%';
const MOVES = ['keydown', 'pointerdown', 'touchstart', 'wheel'] as const;

interface Lines {
    readonly guideBottom: number;
    readonly guideTop: number;
    readonly landing: number;
    readonly leaving: number;
}

const PHONE: Lines = {
    guideBottom: 121,
    guideTop: 73,
    landing: 141,
    leaving: 164,
};
const COMPUTER: Lines = {
    guideBottom: 168,
    guideTop: 104,
    landing: 200,
    leaving: 232,
};

interface MenuAnchors {
    readonly all: readonly string[];
    readonly reveal: () => void;
    readonly shown: readonly string[];
}

export interface MenuGuideState {
    readonly active: string | null;
    readonly isLeaving: boolean;
    readonly isStuck: boolean;
    readonly jumpTo: (anchor: string, revealsFirst?: boolean) => void;
    readonly sideTone: PanelTone;
    readonly tone: PanelTone;
}

function toneOf(element: Element | undefined): PanelTone | null {
    const tone = element?.getAttribute(PANEL_MARK);
    return Object.values(PanelTone).find((one) => one === tone) ?? null;
}

function useSeen(
    root: RefObject<HTMLElement | null>,
    mark: string,
    rootMargin: string,
    contents: string,
): readonly Element[] {
    const [seen, setSeen] = useState<readonly Element[]>([]);

    useEffect(() => {
        const parts = [
            ...(root.current?.querySelectorAll(`[${CSS.escape(mark)}]`) ?? []),
        ];
        const inside = new Set<Element>();
        const observer = new IntersectionObserver(
            (entries) => {
                for (const { isIntersecting, target } of entries) {
                    if (isIntersecting) {
                        inside.add(target);
                    } else {
                        inside.delete(target);
                    }
                }
                setSeen(parts.filter((part) => inside.has(part)));
            },
            { rootMargin },
        );
        for (const part of parts) {
            observer.observe(part);
        }
        return () => observer.disconnect();
    }, [contents, mark, root, rootMargin]);

    return seen;
}

function anchorIn(hash: string, anchors: readonly string[]): string | null {
    let name: string;
    try {
        name = decodeURIComponent(hash.replace(/^#/, ''));
    } catch {
        return null;
    }
    return (
        [name, `${ANCHOR_START}${name}`].find((anchor) =>
            anchors.includes(anchor),
        ) ?? null
    );
}

export function useMenuGuide(
    root: RefObject<HTMLElement | null>,
    { all, reveal, shown }: MenuAnchors,
): MenuGuideState {
    const lines = useIsMobile() ? PHONE : COMPUTER;
    const contents = shown.join(',');
    const above = useSeen(
        root,
        CATEGORY_MARK,
        `${FAR}px 0px -${MIDDLE} 0px`,
        contents,
    );
    const atGuide = useSeen(
        root,
        PANEL_MARK,
        `-${lines.guideBottom + 1}px 0px ${FAR}px 0px`,
        contents,
    );
    const beside = useSeen(root, PANEL_MARK, '-112px 0px -16px 0px', contents);
    const start = useSeen(
        root,
        START_MARK,
        `-${lines.guideTop}px 0px ${FAR}px 0px`,
        contents,
    );
    const end = useSeen(
        root,
        END_MARK,
        `-${lines.leaving}px 0px ${FAR}px 0px`,
        contents,
    );
    const [landed, setLanded] = useState<string | null>(null);
    const landing = useRef<AbortController | null>(null);

    function holdLanded(anchor: string): void {
        landing.current?.abort();
        const watching = new AbortController();
        landing.current = watching;
        const looking = onNextFrame(() => {
            const top = document
                .getElementById(anchor)
                ?.getBoundingClientRect().top;
            if (
                top === undefined ||
                Math.abs(top - lines.landing) > READING_DISTANCE
            ) {
                watching.abort();
                setLanded(null);
            }
        });
        watching.signal.addEventListener('abort', looking.cancel);
        window.addEventListener('scroll', looking.plan, {
            passive: true,
            signal: watching.signal,
        });
    }

    function drawWhole(): void {
        root.current?.setAttribute(WHOLE_MARK, '');
    }

    function goTo(anchor: string): void {
        const category = document.getElementById(anchor);
        if (!category) {
            return;
        }
        landing.current?.abort();
        const arriving = new AbortController();
        landing.current = arriving;
        const origin = document.activeElement;
        let timer = 0;
        const arrive = (): void => {
            window.clearTimeout(timer);
            arriving.abort();
            const { activeElement } = document;
            if (activeElement === origin || activeElement === document.body) {
                document
                    .getElementById(`${anchor}-title`)
                    ?.focus({ preventScroll: true });
            }
            holdLanded(anchor);
        };
        arriving.signal.addEventListener('abort', () => {
            window.clearTimeout(timer);
        });
        drawWhole();
        setLanded(anchor);
        window.addEventListener('scrollend', arrive, {
            signal: arriving.signal,
        });
        timer = window.setTimeout(arrive, LONGEST_LANDING_MS);
        category.scrollIntoView({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
            block: 'start',
        });
        window.history.replaceState(
            window.history.state,
            '',
            `#${encodeURIComponent(anchor)}`,
        );
    }

    function jumpTo(anchor: string, revealsFirst = false): void {
        if (!revealsFirst && document.getElementById(anchor) !== null) {
            goTo(anchor);
            return;
        }
        reveal();
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => goTo(anchor));
        });
    }

    const followHash = useEffectEvent((isFirst: boolean): void => {
        const anchor = anchorIn(window.location.hash, all);
        if (anchor === null) {
            return;
        }
        if (isFirst) {
            drawWhole();
            document
                .getElementById(anchor)
                ?.scrollIntoView({ behavior: 'instant', block: 'start' });
            setLanded(anchor);
            holdLanded(anchor);
        } else {
            jumpTo(anchor);
        }
    });

    useEffect(() => {
        const watching = new AbortController();
        const { signal } = watching;
        let hasMoved = false;
        for (const name of MOVES) {
            window.addEventListener(
                name,
                () => {
                    hasMoved = true;
                },
                { once: true, passive: true, signal },
            );
        }
        void document.fonts.ready.then(() => {
            if (!hasMoved && !signal.aborted) {
                followHash(true);
            }
        });
        window.addEventListener('hashchange', () => followHash(false), {
            signal,
        });
        return () => {
            watching.abort();
            landing.current?.abort();
        };
    }, []);

    return {
        active: landed ?? above.at(-1)?.id ?? shown[0] ?? null,
        isLeaving: above.length > 0 && end.length === 0,
        isStuck: above.length > 0 && start.length === 0,
        jumpTo,
        sideTone: beside.some((panel) => toneOf(panel) === PanelTone.Dark)
            ? PanelTone.Dark
            : PanelTone.White,
        tone: toneOf(atGuide[0]) ?? PanelTone.Sand,
    };
}
