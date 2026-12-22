import { DESKTOP_QUERY } from '~/scripts/utils';

import type { DishElements } from './dish-carousel';
import type { LayerStack } from './layers';

import { DishCarousel } from './dish-carousel';
import { DishSwitch } from './dish-switch';

enum SliderSelector {
    Runway = '[data-mino-dish-runway]',
    Slide = '[data-mino-dish]',
}

interface Drag {
    pointerId: number;
    startX: number;
    startScroll: number;
    distance: number;
}

const DESKTOP_STEP = 0.5;
const PHONE_STEP = 0.65;
const FOLLOW_SPEED = 20;
const FIRST_FRAME = 0.016;
const LONGEST_FRAME = 0.05;
const RESTING = 0.0004;
const DRAG_THRESHOLD = 8;
const DRAG_RETURN = 50;
const DRAG_SLACK = 0.05;
const COUNT_TIME = 500;
const COUNT_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

function clamp(value: number, low: number, high: number): number {
    return Math.min(high, Math.max(low, value));
}

export class DishSlider extends DishCarousel {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private readonly runway: HTMLElement | null;

    private readonly transition: DishSwitch;

    private readonly number: HTMLElement;

    private step = 1;

    private centers: number[] = [];

    private position = 0;

    private target = 0;

    private frame = 0;

    private previousFrame = 0;

    private measuredWidth = 0;

    private drag: Drag | null = null;

    public constructor(
        elements: DishElements,
        private readonly layers: LayerStack,
    ) {
        super(elements);
        this.number = elements.number;
        this.transition = new DishSwitch(elements.track);
        this.runway =
            elements.panel.parentElement?.querySelector<HTMLElement>(
                SliderSelector.Runway,
            ) ?? null;
        this.measure();
        this.target = this.scrollIndex();
        this.position = this.target;
        this.mark(Math.round(this.target));
        this.place();
        this.listen();
    }

    protected override mark(index: number): void {
        const direction = Math.sign(index - this.current);
        super.mark(index);
        if (direction !== 0) {
            this.number.animate(
                [{ translate: `0 ${110 * direction}%` }, { translate: '0 0' }],
                { duration: COUNT_TIME, easing: COUNT_EASE },
            );
        }
    }

    protected show(index: number): void {
        this.scrollToIndex(index, 'smooth');
    }

    protected restart(): void {
        this.position = 0;
        this.target = 0;
        this.measure();
        this.place();
        this.scrollToIndex(0, 'instant');
    }

    protected replace(slides: readonly HTMLElement[], direction: 1 | -1): void {
        this.transition.leave(this.slides, direction);
        this.fill(slides);
        this.transition.enter(slides[0], direction);
    }

    private listen(): void {
        window.addEventListener('scroll', () => this.read(), { passive: true });
        window.addEventListener('resize', () => {
            if (
                window.innerWidth !== this.measuredWidth ||
                this.desktop.matches
            ) {
                this.remeasure();
            }
        });
        void document.fonts.ready.then(() => this.remeasure());

        this.track.addEventListener('focusin', (event) => {
            const slide =
                event.target instanceof Element &&
                event.target.matches(':focus-visible')
                    ? event.target.closest<HTMLElement>(SliderSelector.Slide)
                    : null;
            const index = slide ? this.slides.indexOf(slide) : -1;
            if (index !== -1 && index !== this.current) {
                this.scrollToIndex(index, 'smooth');
            }
        });
        this.track.addEventListener('pointerdown', (event) => {
            if (event.button === 0) {
                this.drag = {
                    distance: 0,
                    pointerId: event.pointerId,
                    startScroll: window.scrollY,
                    startX: event.clientX,
                };
            }
        });
        this.track.addEventListener('pointermove', (event) => {
            this.move(event);
        });
        this.track.addEventListener('pointerup', (event) => {
            this.release(event);
        });
        this.track.addEventListener('pointercancel', (event) => {
            this.release(event);
        });
    }

    private move(event: PointerEvent): void {
        const { drag } = this;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }

        const distance = event.clientX - drag.startX;
        if (drag.distance === 0) {
            if (Math.abs(distance) < DRAG_THRESHOLD) {
                return;
            }
            this.track.setPointerCapture(event.pointerId);
        }

        drag.distance = distance;
        const spacing = (this.centers[1] ?? 0) - (this.centers[0] ?? 0);
        if (spacing <= 0) {
            return;
        }

        const start = this.start();
        window.scrollTo({
            behavior: 'instant',
            top: clamp(
                drag.startScroll - (distance / spacing) * this.step,
                start,
                start + this.lastIndex() * this.step,
            ),
        });
    }

    private release(event: PointerEvent): void {
        const { drag } = this;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }

        this.drag = null;
        if (drag.distance === 0) {
            return;
        }

        const reached = (window.scrollY - this.start()) / this.step;
        const origin = (drag.startScroll - this.start()) / this.step;
        const forward = Math.ceil(reached - DRAG_SLACK);
        const backward = Math.floor(reached + DRAG_SLACK);
        const chosen = drag.distance < 0 ? forward : backward;
        this.scrollToIndex(
            Math.abs(drag.distance) < DRAG_RETURN ? Math.round(origin) : chosen,
            'smooth',
        );
    }

    private read(): void {
        this.target = this.scrollIndex();
        const nearest = Math.round(this.target);
        if (nearest !== this.current) {
            this.mark(nearest);
        }
        if (this.target !== this.position && this.frame === 0) {
            this.previousFrame = 0;
            this.frame = window.requestAnimationFrame((now) => this.tick(now));
        }
    }

    private tick(now: number): void {
        const elapsed =
            this.previousFrame === 0
                ? FIRST_FRAME
                : Math.min(LONGEST_FRAME, (now - this.previousFrame) / 1000);
        this.previousFrame = now;
        this.position +=
            (this.target - this.position) *
            (1 - Math.exp(-elapsed * FOLLOW_SPEED));
        const resting = Math.abs(this.target - this.position) < RESTING;
        if (resting) {
            this.position = this.target;
        }
        this.place();
        this.frame = resting
            ? 0
            : window.requestAnimationFrame((next) => this.tick(next));
    }

    private place(): void {
        const index = clamp(Math.floor(this.position), 0, this.lastIndex());
        const from = this.centers[index] ?? 0;
        const to = this.centers[index + 1] ?? from;
        const center = from + (to - from) * (this.position - index);
        const shift = window.innerWidth / 2 - center;
        this.track.style.transform = `translate3d(${shift}px, 0, 0)`;
        this.slides.forEach((slide, position) => {
            const offset = clamp(position - this.position, -1, 1);
            slide.style.setProperty('--dish-offset', offset.toFixed(4));
            slide.style.setProperty(
                '--dish-distance',
                Math.abs(offset).toFixed(4),
            );
        });
    }

    private measure(): void {
        this.step =
            this.panel.offsetHeight *
            (this.desktop.matches ? DESKTOP_STEP : PHONE_STEP);
        this.centers = this.slides.map(
            (slide) =>
                slide.offsetLeft -
                this.track.offsetLeft +
                slide.offsetWidth / 2,
        );
        this.runway?.style.setProperty(
            '--dish-count',
            String(this.slides.length),
        );
        this.measuredWidth = window.innerWidth;
    }

    private remeasure(): void {
        this.measure();
        this.place();
        this.read();
    }

    private start(): number {
        const layer = this.panel.parentElement;

        return layer ? this.layers.resting(layer) : 0;
    }

    private scrollIndex(): number {
        return clamp(
            (window.scrollY - this.start()) / this.step,
            0,
            this.lastIndex(),
        );
    }

    private scrollToIndex(index: number, behavior: ScrollBehavior): void {
        window.scrollTo({
            behavior,
            top: this.start() + clamp(index, 0, this.lastIndex()) * this.step,
        });
    }

    private lastIndex(): number {
        return Math.max(0, this.slides.length - 1);
    }
}
