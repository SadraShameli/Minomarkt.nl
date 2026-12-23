import { DESKTOP_QUERY, MOTION_QUERY } from '~/scripts/utils';

enum LayerSelector {
    Layer = '[data-mino-layer]',
    Panel = '[data-mino-panel]',
    Backdrop = '[data-mino-backdrop]',
}

export interface Layer {
    element: HTMLElement;
    panel: HTMLElement;
}

interface LayerShape {
    corner: number;
    gap: number;
    shrinkFirst: number;
    shrinkNext: number;
}

const DESKTOP_SHAPE: LayerShape = {
    corner: 44,
    gap: 30,
    shrinkFirst: 0,
    shrinkNext: 0,
};
const PHONE_SHAPE: LayerShape = {
    corner: 32,
    gap: 20,
    shrinkFirst: 50,
    shrinkNext: 64,
};
const LIFT_START = 0.3;
const FADE_DISTANCE = 110;
const FADE_OFFSET = 4;
const FOCUS_CLEARANCE = { bottom: 128, top: 96 } as const;

function clamp(value: number, low = 0, high = 1): number {
    return Math.min(high, Math.max(low, value));
}

export class LayerStack {
    private readonly layers: readonly Layer[];

    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private colors: string[] = [];

    private usesPointer = false;

    public constructor(private readonly backdrop: HTMLElement) {
        this.layers = Array.from(
            document.querySelectorAll<HTMLElement>(LayerSelector.Layer),
        ).flatMap((element) => {
            const panel = element.querySelector<HTMLElement>(
                LayerSelector.Panel,
            );

            return panel ? [{ element, panel }] : [];
        });
    }

    public start(): void {
        const refresh = (): void => {
            this.colors = this.layers.map(
                ({ panel }) => getComputedStyle(panel).backgroundColor,
            );
            this.paint();
        };

        refresh();
        window.addEventListener('scroll', () => this.paint(), {
            passive: true,
        });
        window.addEventListener('resize', refresh);
        window.addEventListener('load', refresh);
        window.addEventListener(
            'pointerdown',
            () => {
                this.usesPointer = true;
            },
            { capture: true, passive: true },
        );
        window.addEventListener(
            'keydown',
            () => {
                this.usesPointer = false;
            },
            { capture: true },
        );
        this.layers.slice(1).forEach((layer) => {
            layer.element.addEventListener('focusin', ({ target }) => {
                if (
                    !this.usesPointer &&
                    target instanceof Element &&
                    target.matches(':focus-visible')
                ) {
                    this.reveal(layer, target);
                }
            });
        });
    }

    public edgeAbove(element: Element): number {
        const index = this.layers.findIndex((layer) =>
            layer.element.contains(element),
        );
        const previous = this.layers[index - 1];

        return previous
            ? Math.max(0, previous.panel.getBoundingClientRect().bottom)
            : 0;
    }

    public resting(element: HTMLElement): number {
        const top =
            element.getBoundingClientRect().top +
            window.scrollY -
            this.stickyTop();

        return this.layers[0]?.element === element
            ? top
            : top + this.backdrop.offsetHeight;
    }

    public release({ element, panel }: Layer): number {
        return (
            element.getBoundingClientRect().bottom +
            window.scrollY -
            this.stickyTop() -
            panel.offsetHeight
        );
    }

    public layerOf(element: Element): Layer | null {
        return (
            this.layers.find((layer) => layer.element.contains(element)) ?? null
        );
    }

    private stickyTop(): number {
        return this.backdrop.getBoundingClientRect().top;
    }

    private paint(): void {
        const shape = this.desktop.matches ? DESKTOP_SHAPE : PHONE_SHAPE;
        const start = this.stickyTop();
        const viewport = window.innerHeight - start;
        const full = this.backdrop.offsetHeight;
        const last = this.layers.length - 1;
        const boxes = this.layers.map(({ element, panel }) => {
            const { bottom, height, top } = panel.getBoundingClientRect();

            return {
                bottom: bottom - start,
                height,
                panelTop: top - start,
                top: element.getBoundingClientRect().top - start,
            };
        });
        const found = boxes.findIndex(
            ({ bottom }) => bottom > viewport * LIFT_START,
        );
        const current = found === -1 ? last : found;

        this.backdrop.style.backgroundColor =
            this.colors[Math.min(current + 1, last)] ?? '';
        this.layers.forEach(({ element, panel }, index) => {
            const box = boxes[index];
            if (!box) {
                return;
            }

            const above = boxes[index - 1]?.bottom ?? 0;
            const isNext = index === current + 1 && box.top <= 1;
            const fade = isNext
                ? clamp((viewport - above - FADE_OFFSET) / FADE_DISTANCE)
                : 0;
            const lift = clamp(1 - above / (viewport * LIFT_START));
            const covered =
                box.height <= full + 1 ? Math.max(0, full - viewport) : 0;
            const lowered = index === 0 ? Math.max(0, box.panelTop) : 0;
            const shrink = clamp(
                full - box.bottom,
                0,
                index === 0 ? shape.shrinkFirst : shape.shrinkNext,
            );
            const cut =
                index === last
                    ? 0
                    : lift * (shape.gap + covered + lowered + shrink);
            const corner = index === last ? 0 : lift * shape.corner;

            element.style.opacity = String(index <= current ? 1 : fade);
            panel.style.setProperty('--layer-cut', `${cut}px`);
            panel.style.setProperty('--layer-corner', `${corner}px`);
        });
    }

    private reveal(layer: Layer, target: Element): void {
        const { element, panel } = layer;
        const start = this.resting(element);
        const release = this.release(layer);
        const origin = panel.getBoundingClientRect().top;
        const box = target.getBoundingClientRect();
        const lowest = Math.max(
            0,
            box.bottom -
                origin -
                (window.innerHeight -
                    this.stickyTop() -
                    FOCUS_CLEARANCE.bottom),
        );
        const highest = Math.max(
            lowest,
            box.top - origin - FOCUS_CLEARANCE.top,
        );
        const first = lowest > 0 ? release + lowest : start;
        const top = clamp(window.scrollY, first, release + highest);

        if (Math.abs(top - window.scrollY) > 1) {
            window.scrollTo({ behavior: 'instant', top });
        }
    }
}

export function createLayerStack(): LayerStack | null {
    const backdrop = document.querySelector<HTMLElement>(
        LayerSelector.Backdrop,
    );

    return backdrop && window.matchMedia(MOTION_QUERY).matches
        ? new LayerStack(backdrop)
        : null;
}
