import { MOTION_QUERY } from '~/scripts/utils';

export interface FilmPosition {
    readonly index: number;
    readonly zoom: number;
}

interface PageSize {
    readonly width: number;
    readonly height: number;
}

interface Drag {
    readonly x: number;
    readonly y: number;
    readonly left: number;
    readonly top: number;
    distance: number;
}

export const LARGEST_ZOOM = 4;
export const ZOOM_STEP = 0.5;

const DRAG_FROM = 4;
const DRAGGING_CLASS = 'mino-zoom-film--dragging';
const ZOOMED_CLASS = 'mino-zoom-film--zoomed';
const SETTLE_MS = 700;
const INSTANT_MS = 80;
const PHONE_QUERY = '(max-width: 50em)';

export class ZoomFilm {
    private index = 0;

    private zoom = 1;

    private drag: Drag | null = null;

    private wasDragged = false;

    private heldIndex: number | null = null;

    private timer = 0;

    private frame = 0;

    private readonly listeners = new AbortController();

    private readonly sizes = new ResizeObserver(() => {
        this.measure();
        this.moveTo(this.index, false);
    });

    constructor(
        private readonly view: HTMLElement,
        private readonly track: HTMLElement,
        private readonly pages: readonly PageSize[],
        first: number,
        private readonly moved: (position: FilmPosition) => void,
    ) {
        this.index = first;
        const { signal } = this.listeners;
        view.addEventListener('scroll', () => this.plan(), {
            passive: true,
            signal,
        });
        view.addEventListener('keydown', (event) => this.onKey(event), {
            signal,
        });
        view.addEventListener('wheel', (event) => this.onWheel(event), {
            passive: false,
            signal,
        });
        view.addEventListener('pointerdown', (event) => this.grab(event), {
            signal,
        });
        view.addEventListener('click', (event) => this.onClick(event), {
            signal,
        });
        window.addEventListener('pointermove', (event) => this.pull(event), {
            signal,
        });
        window.addEventListener('pointerup', () => this.release(), { signal });
        this.sizes.observe(view);
        this.measure();
        this.moveTo(first, false);
    }

    destroy(): void {
        this.listeners.abort();
        this.sizes.disconnect();
        window.clearTimeout(this.timer);
        cancelAnimationFrame(this.frame);
    }

    step(by: number): void {
        this.moveTo(this.index + by);
    }

    zoomBy(by: number): void {
        this.zoomTo(this.zoom + by);
    }

    fit(): void {
        this.zoomTo(this.zoom > 1 ? 1 : 2);
    }

    private get motion(): boolean {
        return window.matchMedia(MOTION_QUERY).matches;
    }

    private pageAt(index: number): HTMLElement | null {
        const page = this.track.children[index];

        return page instanceof HTMLElement ? page : null;
    }

    private report(): void {
        this.moved({ index: this.index, zoom: this.zoom });
    }

    private measure(): void {
        const { clientHeight, clientWidth } = this.view;
        if (clientWidth === 0) {
            return;
        }
        const widths = this.pages.map(({ height, width }) =>
            Math.floor(
                Math.min((clientHeight * width) / height, clientWidth) *
                    this.zoom,
            ),
        );
        widths.forEach((width, index) => {
            const page = this.pageAt(index);
            if (page) {
                page.style.width = `${width}px`;
            }
        });
        const side = (width: number | undefined): string =>
            `${Math.max(0, (clientWidth - (width ?? clientWidth)) / 2)}px`;
        this.track.style.paddingInline = `${side(widths[0])} ${side(widths.at(-1))}`;
        this.view.classList.toggle(ZOOMED_CLASS, this.zoom > 1);
    }

    private moveTo(index: number, isSmooth = true): void {
        const page = this.pageAt(index);
        if (!page) {
            return;
        }
        this.hold(index, isSmooth ? SETTLE_MS : INSTANT_MS);
        this.view.scrollTo({
            behavior: isSmooth && this.motion ? 'smooth' : 'instant',
            left:
                this.zoom > 1
                    ? page.offsetLeft
                    : page.offsetLeft -
                      (this.view.clientWidth - page.offsetWidth) / 2,
            top: 0,
        });
        if (this.index !== index) {
            this.index = index;
            this.report();
        }
    }

    private hold(index: number, time: number): void {
        this.heldIndex = index;
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => {
            this.heldIndex = null;
        }, time);
    }

    private plan(): void {
        this.frame ||= requestAnimationFrame(() => {
            this.frame = 0;
            this.follow();
        });
    }

    private follow(): void {
        if (this.heldIndex !== null) {
            return;
        }
        const middle = this.view.scrollLeft + this.view.clientWidth / 2;
        const distances = Array.from(this.track.children, (page) =>
            page instanceof HTMLElement
                ? Math.abs(page.offsetLeft + page.offsetWidth / 2 - middle)
                : Infinity,
        );
        const index = distances.indexOf(Math.min(...distances));
        if (index >= 0 && index !== this.index) {
            this.index = index;
            this.report();
        }
    }

    private zoomTo(wanted: number, x?: number, y?: number): void {
        const near = Math.abs(wanted - 1) < 0.08 ? 1 : wanted;
        const zoom = Math.min(LARGEST_ZOOM, Math.max(1, near));
        const page = this.pageAt(this.index);
        if (zoom === this.zoom || !page) {
            return;
        }
        const view = this.view.getBoundingClientRect();
        const before = page.getBoundingClientRect();
        const pointX = x ?? view.left + view.width / 2;
        const pointY = y ?? view.top + view.height / 2;
        const share = (point: number, start: number, size: number): number =>
            Math.min(1, Math.max(0, (point - start) / size));
        const shareX = share(pointX, before.left, before.width);
        const shareY = share(pointY, before.top, before.height);

        this.zoom = zoom;
        this.hold(this.index, INSTANT_MS);
        this.measure();
        if (zoom === 1) {
            this.moveTo(this.index, false);
        } else {
            this.view.scrollTo({
                behavior: 'instant',
                left:
                    page.offsetLeft +
                    shareX * page.offsetWidth -
                    (pointX - view.left),
                top:
                    page.offsetTop +
                    shareY * page.offsetHeight -
                    (pointY - view.top),
            });
        }
        if (this.motion) {
            const after = page.getBoundingClientRect();
            page.animate(
                [
                    {
                        transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width})`,
                        transformOrigin: '0 0',
                    },
                    { transform: 'none', transformOrigin: '0 0' },
                ],
                { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
            );
        }
        this.report();
    }

    private onKey(event: KeyboardEvent): void {
        const actions: Readonly<Record<string, () => void>> = {
            '+': () => this.zoomBy(ZOOM_STEP),
            '-': () => this.zoomBy(-ZOOM_STEP),
            '0': () => this.zoomTo(1),
            '=': () => this.zoomBy(ZOOM_STEP),
            ...(this.zoom === 1 && {
                ArrowLeft: () => this.step(-1),
                ArrowRight: () => this.step(1),
            }),
        };
        const action = actions[event.key];
        if (action && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            action();
        }
    }

    private onWheel(event: WheelEvent): void {
        if (event.ctrlKey) {
            event.preventDefault();
            this.zoomTo(
                this.zoom * (event.deltaY < 0 ? 1.12 : 0.89),
                event.clientX,
                event.clientY,
            );
        }
    }

    private onClick(event: MouseEvent): void {
        if (this.wasDragged) {
            this.wasDragged = false;
            return;
        }
        const index = Array.from(this.track.children).findIndex(
            (page) =>
                event.target instanceof Node && page.contains(event.target),
        );
        if (index < 0) {
            return;
        }
        if (index !== this.index && this.zoom === 1) {
            this.moveTo(index);
            return;
        }
        const larger = window.matchMedia(PHONE_QUERY).matches ? 3 : 2;
        this.zoomTo(this.zoom > 1 ? 1 : larger, event.clientX, event.clientY);
    }

    private grab(event: PointerEvent): void {
        if (
            event.pointerType === 'mouse' &&
            event.button === 0 &&
            this.zoom > 1
        ) {
            this.drag = {
                distance: 0,
                left: this.view.scrollLeft,
                top: this.view.scrollTop,
                x: event.clientX,
                y: event.clientY,
            };
        }
    }

    private pull(event: PointerEvent): void {
        const { drag } = this;
        if (!drag) {
            return;
        }
        const x = event.clientX - drag.x;
        const y = event.clientY - drag.y;
        drag.distance = Math.max(drag.distance, Math.hypot(x, y));
        if (drag.distance > DRAG_FROM) {
            this.view.classList.add(DRAGGING_CLASS);
            this.view.scrollTo({
                behavior: 'instant',
                left: drag.left - x,
                top: drag.top - y,
            });
        }
    }

    private release(): void {
        if (this.drag) {
            this.wasDragged = this.drag.distance > DRAG_FROM;
            this.drag = null;
            this.view.classList.remove(DRAGGING_CLASS);
        }
    }
}
