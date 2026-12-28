import { useMotionValueEvent, useScroll } from 'motion/react';
import {
    type RefObject,
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
} from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { pixelsOf } from '~/lib/pixels-of';

import type { WatchedPart, WatchPart } from './layer-reveal';
import {
    COMPUTER_SHAPE,
    currentLayer,
    isPartRevealed,
    type LayerBox,
    layerLooks,
    PHONE_SHAPE,
    placeForFocus,
} from './layer-values';

interface Layer {
    readonly color: string;
    readonly element: HTMLElement;
    readonly panel: HTMLElement;
}

interface PartPlace {
    readonly height: number;
    readonly offset: number;
    readonly panel: HTMLElement | null;
}

interface LayerStack {
    readonly footerTop: () => number;
    readonly heldHeight: () => number;
    readonly watch: WatchPart | null;
}

const LAYER = '[data-layer]';
const PANEL = '[data-layer-panel]';
const FOOTER = '[data-site-footer]';
const HEADER = 'header:not(main header)';
const BARS = '[data-messages-above="bar"]:not([inert])';
const COMPUTER_QUERY = '(min-width: 801px)';
const FOCUS_GAP = 16;
const REST_MS = 150;

function offsetIn(part: HTMLElement, panel: HTMLElement | null): number {
    let offset = 0;
    let element: Element | null = part;
    while (element instanceof HTMLElement && element !== panel) {
        offset += element.offsetTop;
        element = element.offsetParent;
    }

    return offset;
}

function footerOf(): HTMLElement | null {
    return document.querySelector<HTMLElement>(FOOTER);
}

function colorOf(panel: HTMLElement): string {
    return getComputedStyle(panel).backgroundColor;
}

function readLayers(root: HTMLElement): Layer[] {
    const layers = [...root.querySelectorAll<HTMLElement>(LAYER)].flatMap(
        (element) => {
            const panel = element.querySelector<HTMLElement>(PANEL);

            return panel ? [{ color: colorOf(panel), element, panel }] : [];
        },
    );
    const footer = footerOf();

    return footer
        ? [
              ...layers,
              { color: colorOf(footer), element: footer, panel: footer },
          ]
        : layers;
}

function freeRoom(): { bottom: number; top: number } {
    const header = document.querySelector(HEADER)?.getBoundingClientRect();
    const bar = document.querySelector(BARS)?.getBoundingClientRect();

    return {
        bottom: (bar?.top ?? window.innerHeight) - FOCUS_GAP,
        top: (header?.bottom ?? 0) + FOCUS_GAP,
    };
}

export function useLayers(
    rootRef: RefObject<HTMLElement | null>,
    backdropRef: RefObject<HTMLElement | null>,
): LayerStack {
    const isStill = useReducedMotion();
    const { scrollY } = useScroll();
    const layers = useRef<readonly Layer[]>([]);
    const edges = useRef<ReadonlyMap<Element, number>>(new Map());
    const parts = useRef(new Map<HTMLElement, WatchedPart>());
    const places = useRef<ReadonlyMap<HTMLElement, PartPlace>>(new Map());
    const rest = useRef(0);

    const naturalTop = ({ element, panel }: Layer): number => {
        if (element !== panel || !rootRef.current) {
            return element.getBoundingClientRect().top;
        }
        const margin = pixelsOf(getComputedStyle(element).marginTop) || 0;

        return rootRef.current.getBoundingClientRect().bottom + margin;
    };

    const paint = (): void => {
        const behind = backdropRef.current;
        if (!behind || layers.current.length === 0) {
            return;
        }
        const viewport = window.innerHeight;
        const boxes = layers.current.map((layer): LayerBox => {
            const { bottom, height, top } = layer.panel.getBoundingClientRect();

            return {
                bottom,
                height,
                panelTop: top,
                top: naturalTop(layer),
            };
        });
        const looks = layerLooks({
            boxes,
            full: behind.offsetHeight,
            shape: window.matchMedia(COMPUTER_QUERY).matches
                ? COMPUTER_SHAPE
                : PHONE_SHAPE,
            viewport,
        });
        const next = Math.min(
            currentLayer({ boxes, viewport }) + 1,
            boxes.length - 1,
        );
        behind.style.backgroundColor = layers.current[next]?.color ?? '';
        for (const [place, { element, panel }] of layers.current.entries()) {
            const { corner = 0, cut = 0, opacity = 1 } = looks[place] ?? {};
            element.style.opacity = String(opacity);
            panel.style.setProperty('--layer-cut', `${cut}px`);
            panel.style.setProperty('--layer-corner', `${corner}px`);
        }
        edges.current = new Map(
            layers.current.map(({ panel }, place) => [
                panel,
                Math.max(
                    0,
                    (boxes[place - 1]?.bottom ?? 0) -
                        (looks[place - 1]?.cut ?? 0),
                ),
            ]),
        );
    };

    const measureParts = (): void => {
        places.current = new Map(
            [...parts.current.keys()].map((element) => {
                const panel = element.closest<HTMLElement>(PANEL);

                return [
                    element,
                    {
                        height: element.offsetHeight,
                        offset: offsetIn(element, panel),
                        panel,
                    },
                ];
            }),
        );
    };

    const revealParts = (): void => {
        const tops = new Map(
            layers.current.map(({ panel }) => [
                panel,
                panel.getBoundingClientRect().top,
            ]),
        );
        for (const [element, { change, isLate }] of parts.current) {
            const place = places.current.get(element);
            const top = place?.panel ? tops.get(place.panel) : undefined;
            if (!place?.panel || top === undefined) {
                continue;
            }
            const isRevealed = isPartRevealed({
                edge: edges.current.get(place.panel) ?? 0,
                height: place.height,
                isLate,
                top: top + place.offset,
                viewport: window.innerHeight,
            });
            if (isRevealed !== null) {
                change(isRevealed);
            }
        }
    };

    const refresh = useEffectEvent((): void => {
        if (!rootRef.current) {
            return;
        }
        layers.current = readLayers(rootRef.current);
        paint();
        measureParts();
        revealParts();
    });

    const showFocus = useEffectEvent(({ target }: FocusEvent): void => {
        if (!(target instanceof Element) || !target.matches(':focus-visible')) {
            return;
        }
        const layer = layers.current
            .slice(1)
            .find(({ element }) => element.contains(target));
        if (!layer || !backdropRef.current) {
            return;
        }
        const { element, panel } = layer;
        const scrolled = window.scrollY;
        const isFooter = element === panel;
        const end = isFooter
            ? document.documentElement.scrollHeight
            : element.getBoundingClientRect().bottom + scrolled;
        const top = placeForFocus({
            free: freeRoom(),
            origin: panel.getBoundingClientRect().top,
            release: end - panel.offsetHeight,
            resting:
                naturalTop(layer) + scrolled + backdropRef.current.offsetHeight,
            scrolled,
            target: target.getBoundingClientRect(),
        });
        if (Math.abs(top - scrolled) > 1) {
            window.scrollTo({ behavior: 'instant', top });
        }
    });

    useMotionValueEvent(scrollY, 'change', () => {
        if (isStill) {
            return;
        }
        paint();
        if (rest.current === 0) {
            measureParts();
        }
        window.clearTimeout(rest.current);
        rest.current = window.setTimeout(() => {
            rest.current = 0;
        }, REST_MS);
        revealParts();
    });

    useEffect(() => {
        const element = rootRef.current;
        if (isStill || !element) {
            return undefined;
        }
        const watching = new AbortController();
        const { signal } = watching;
        const sizes = new ResizeObserver(() => refresh());
        sizes.observe(element);
        window.addEventListener('resize', () => refresh(), { signal });
        document.addEventListener('focusin', (event) => showFocus(event), {
            signal,
        });
        refresh();

        return () => {
            watching.abort();
            sizes.disconnect();
            window.clearTimeout(rest.current);
            rest.current = 0;
            for (const { element: layer, panel } of layers.current) {
                layer.style.removeProperty('opacity');
                panel.style.removeProperty('--layer-cut');
                panel.style.removeProperty('--layer-corner');
            }
            layers.current = [];
        };
    }, [isStill, rootRef]);

    const watch = useCallback<WatchPart>((element, part) => {
        parts.current.set(element, part);

        return () => {
            parts.current.delete(element);
        };
    }, []);

    const footerTop = useCallback((): number => {
        const above = layers.current.at(-2)?.panel;
        const cut = pixelsOf(
            above?.style.getPropertyValue('--layer-cut') ?? '',
        );
        const edge = above
            ? above.getBoundingClientRect().bottom - (cut || 0)
            : 0;

        return Math.max(edge, footerOf()?.getBoundingClientRect().top ?? 0);
    }, []);

    const heldHeight = useCallback((): number => {
        const layer = rootRef.current?.querySelector<HTMLElement>(LAYER);
        const panel = layer?.querySelector<HTMLElement>(PANEL);

        return layer && panel ? layer.offsetHeight - panel.offsetHeight : 0;
    }, [rootRef]);

    return { footerTop, heldHeight, watch: isStill ? null : watch };
}
