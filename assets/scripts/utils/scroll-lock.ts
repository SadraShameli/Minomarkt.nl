import { isZoomedIn } from './visible-view';

enum ScrollAxis {
    Horizontal = 'horizontal',
    Vertical = 'vertical',
}

interface ScrollMove {
    axis: ScrollAxis;
    delta: number;
}

interface TouchPoint {
    x: number;
    y: number;
}

const SPACE_KEY = ' ';
const KEY_DELTAS: ReadonlyMap<string, number> = new Map([
    ['ArrowDown', 1],
    ['ArrowUp', -1],
    ['End', 1],
    ['Home', -1],
    ['PageDown', 1],
    ['PageUp', -1],
    [SPACE_KEY, 1],
]);
const EDITABLE_SELECTOR = 'input, select, textarea, [contenteditable]';
const PRESSABLE_SELECTOR = 'button, summary, [role="button"]';
const SCROLLABLE_OVERFLOW: ReadonlySet<string> = new Set(['auto', 'scroll']);

export class ScrollLock {
    private static readonly active: ScrollLock[] = [];

    private listeners: AbortController | null = null;

    private touch: TouchPoint | null = null;

    public constructor(private readonly region: HTMLElement) {}

    public lock(): void {
        if (this.listeners) {
            return;
        }

        this.listeners = new AbortController();
        ScrollLock.active.push(this);
        const { signal } = this.listeners;
        document.addEventListener('wheel', (event) => this.onWheel(event), {
            passive: false,
            signal,
        });
        document.addEventListener(
            'touchstart',
            (event) => this.onTouchStart(event),
            { passive: true, signal },
        );
        document.addEventListener(
            'touchmove',
            (event) => this.onTouchMove(event),
            { passive: false, signal },
        );
        document.addEventListener('keydown', (event) => this.onKey(event), {
            signal,
        });
    }

    public release(): void {
        if (!this.listeners) {
            return;
        }

        this.listeners.abort();
        this.listeners = null;
        this.touch = null;
        ScrollLock.active.splice(ScrollLock.active.indexOf(this), 1);
    }

    private onWheel(event: WheelEvent): void {
        if (!event.ctrlKey && !isZoomedIn()) {
            this.hold(event, this.move(event.deltaX, event.deltaY));
        }
    }

    private onTouchStart({ touches }: TouchEvent): void {
        const touch = touches[0];
        this.touch = touch ? { x: touch.clientX, y: touch.clientY } : null;
    }

    private onTouchMove(event: TouchEvent): void {
        const touch = event.touches[0];
        if (!touch || !this.touch || event.touches.length > 1 || isZoomedIn()) {
            return;
        }

        const move = this.move(
            this.touch.x - touch.clientX,
            this.touch.y - touch.clientY,
        );
        if (
            move.axis === ScrollAxis.Vertical ||
            !this.isWithin(event, EDITABLE_SELECTOR)
        ) {
            this.hold(event, move);
        }
    }

    private onKey(event: KeyboardEvent): void {
        const delta = KEY_DELTAS.get(event.key);
        const isSpace = event.key === SPACE_KEY;
        if (
            delta === undefined ||
            event.defaultPrevented ||
            this.isWithin(event, EDITABLE_SELECTOR) ||
            (isSpace && this.isWithin(event, PRESSABLE_SELECTOR))
        ) {
            return;
        }

        this.hold(event, {
            axis: ScrollAxis.Vertical,
            delta: isSpace && event.shiftKey ? -delta : delta,
        });
    }

    private hold(event: Event, move: ScrollMove): void {
        if (
            ScrollLock.active.at(-1) === this &&
            event.cancelable &&
            !this.canScroll(event.target, move)
        ) {
            event.preventDefault();
        }
    }

    private move(x: number, y: number): ScrollMove {
        return Math.abs(x) > Math.abs(y)
            ? { axis: ScrollAxis.Horizontal, delta: x }
            : { axis: ScrollAxis.Vertical, delta: y };
    }

    private isWithin({ target }: Event, selector: string): boolean {
        return target instanceof Element && target.closest(selector) !== null;
    }

    private canScroll(
        target: EventTarget | null,
        { axis, delta }: ScrollMove,
    ): boolean {
        let element = target instanceof Element ? target : null;
        while (element && this.region.contains(element)) {
            const style = getComputedStyle(element);
            const isVertical = axis === ScrollAxis.Vertical;
            const position = isVertical
                ? element.scrollTop
                : element.scrollLeft;
            const room = isVertical
                ? element.scrollHeight - element.clientHeight
                : element.scrollWidth - element.clientWidth;
            if (
                SCROLLABLE_OVERFLOW.has(
                    isVertical ? style.overflowY : style.overflowX,
                ) &&
                (delta < 0 ? position > 0 : position < room - 1)
            ) {
                return true;
            }

            element = element.parentElement;
        }

        return false;
    }
}
