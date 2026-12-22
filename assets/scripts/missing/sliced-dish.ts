import { MOTION_QUERY } from '~/scripts/utils';

import { dropCrumbs } from './crumbs';
import { type DishDrawing, loadDrawing } from './drawings';
import {
    ALL_SLICES,
    nearestSlice,
    SLICE_COUNT,
    sliceMask,
    sliceOffset,
    slicePoint,
} from './slices';

export interface DishElements {
    button: HTMLButtonElement;
    roller: HTMLElement;
    drawing: HTMLElement;
    status: HTMLElement;
    digits: readonly HTMLElement[];
}

export interface DishTexts {
    label: string;
    one: string;
    many: string;
}

interface LiftedSlice {
    element: HTMLElement;
    timer: number | undefined;
}

const LOOSE_CLASS = 'mino-missing-dish__drawing--loose';
const LIFT_DISTANCE = 0.05;
const TAKE_DISTANCE = 0.34;
const TAKE_MS = 520;
const RETURN_MS = 260;
const CRUMB_DISTANCE = 0.3;
const WAVE_DELAY_MS = 400;
const WAVE_STEP_MS = 110;
const WAVE_REST_MS = 6000;

const pause = (duration: number): Promise<void> =>
    new Promise((resolve) => {
        window.setTimeout(resolve, duration);
    });

export class SlicedDish {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly lifted = new Map<number, LiftedSlice>();

    private readonly drawings = new Map<number, Promise<SVGElement>>();

    private left: readonly number[] = ALL_SLICES;

    private current = 0;

    private touched = false;

    private serving = false;

    public constructor(
        private readonly elements: DishElements,
        private readonly dishes: readonly DishDrawing[],
        private readonly texts: DishTexts,
    ) {
        const { button, drawing } = elements;
        const first = drawing.querySelector('svg');
        if (first) {
            this.drawings.set(0, Promise.resolve(first));
        }

        button.addEventListener('pointermove', (event) => {
            this.hover(event);
        });
        button.addEventListener('pointerleave', () => {
            this.putAllBack();
        });
        button.addEventListener('click', (event) => {
            this.take(event);
        });
        void this.invite();
    }

    private get busy(): boolean {
        return this.serving || this.elements.roller.getAnimations().length > 0;
    }

    private get next(): number {
        return (this.current + 1) % this.dishes.length;
    }

    private hover(event: PointerEvent): void {
        if (
            event.pointerType !== 'mouse' ||
            this.busy ||
            !this.motion.matches
        ) {
            return;
        }

        this.touched = true;
        const slice = this.sliceAt(event);
        if (slice !== undefined) {
            this.lift(slice);
        }
    }

    private take(event: MouseEvent): void {
        const slice = event.detail > 0 ? this.sliceAt(event) : this.left[0];
        if (slice === undefined || this.busy) {
            return;
        }

        this.touched = true;
        const loose = this.motion.matches ? this.lift(slice) : undefined;
        this.lifted.delete(slice);
        this.left = this.left.filter((item) => item !== slice);
        this.cut();
        this.announce();
        this.drawingOf(this.next).catch(() => undefined);

        if (loose) {
            const { button } = this.elements;
            dropCrumbs(
                button,
                slicePoint(slice, button.offsetWidth * CRUMB_DISTANCE),
            );
        }

        const gone = loose ? this.flyAway(slice, loose) : Promise.resolve();
        if (this.left.length === 0) {
            this.serving = true;
            void gone.then(() => this.serve());
        }
    }

    private async flyAway(slice: number, loose: HTMLElement): Promise<void> {
        const start = getComputedStyle(loose).translate;
        await loose.animate(
            {
                opacity: [1, 1, 0],
                scale: [1, 1.06],
                translate: [
                    start === 'none' ? '0 0' : start,
                    this.offset(slice, TAKE_DISTANCE),
                ],
            },
            {
                duration: TAKE_MS,
                easing: 'cubic-bezier(.3,.6,.3,1)',
                fill: 'forwards',
            },
        ).finished;
        loose.remove();
    }

    private async serve(): Promise<void> {
        const upcoming = this.next;
        try {
            const drawing = await this.drawingOf(upcoming);
            this.elements.drawing.replaceChildren(drawing);
            this.current = upcoming;
        } catch (error) {
            console.error('[Mino 404] The next dish could not load', error);
        }

        this.left = ALL_SLICES;
        this.cut();
        this.elements.button.setAttribute(
            'aria-label',
            this.texts.label.replace('%s', this.name),
        );
        this.announce();
        this.roll();
        this.serving = false;
    }

    private roll(): void {
        const { digits, roller } = this.elements;
        const moving = [roller, roller.parentElement, ...digits];
        for (const element of moving) {
            element?.style.setProperty('animation', 'none');
        }
        roller.getBoundingClientRect();
        for (const element of moving) {
            element?.style.removeProperty('animation');
        }
    }

    private lift(slice: number): HTMLElement {
        for (const other of this.lifted.keys()) {
            if (other !== slice) {
                this.putBack(other);
            }
        }

        const lifted = this.lifted.get(slice) ?? this.loosen(slice);
        window.clearTimeout(lifted.timer);
        lifted.timer = undefined;
        lifted.element.style.translate = this.offset(slice, LIFT_DISTANCE);

        return lifted.element;
    }

    private loosen(slice: number): LiftedSlice {
        const { drawing, roller } = this.elements;
        const element = drawing.cloneNode(true);
        if (!(element instanceof HTMLElement)) {
            throw new TypeError('The drawing is not an HTML element');
        }

        element.classList.add(LOOSE_CLASS);
        element.style.maskImage = sliceMask([slice]);
        roller.append(element);
        const lifted: LiftedSlice = { element, timer: undefined };
        this.lifted.set(slice, lifted);
        this.cut();
        element.getBoundingClientRect();

        return lifted;
    }

    private putBack(slice: number): void {
        const lifted = this.lifted.get(slice);
        if (!lifted || lifted.timer !== undefined) {
            return;
        }

        lifted.element.style.translate = '0 0';
        lifted.timer = window.setTimeout(() => {
            lifted.element.remove();
            this.lifted.delete(slice);
            this.cut();
        }, RETURN_MS);
    }

    private putAllBack(): void {
        for (const slice of this.lifted.keys()) {
            this.putBack(slice);
        }
    }

    private cut(): void {
        const fixed = this.left.filter((slice) => !this.lifted.has(slice));
        this.elements.drawing.style.maskImage =
            fixed.length === SLICE_COUNT ? '' : sliceMask(fixed);
    }

    private async invite(): Promise<void> {
        const rolling = this.elements.roller.getAnimations();
        await Promise.allSettled(
            rolling.map((animation) => animation.finished),
        );
        await pause(WAVE_DELAY_MS);
        while (this.isIdle()) {
            await this.wave();
            await pause(WAVE_REST_MS);
        }
    }

    private async wave(): Promise<void> {
        for (const slice of ALL_SLICES) {
            if (!this.isIdle()) {
                return;
            }
            this.lift(slice);
            await pause(WAVE_STEP_MS);
        }
        if (this.isIdle()) {
            this.putAllBack();
        }
    }

    private isIdle(): boolean {
        return !this.touched && this.motion.matches;
    }

    private announce(): void {
        const count = this.left.length;
        const text = count === 1 ? this.texts.one : this.texts.many;
        this.elements.status.textContent = text
            .replace('%1$s', String(count))
            .replace(count === 1 ? '%s' : '%2$s', this.name);
    }

    private get name(): string {
        return this.dishes[this.current]?.name ?? '';
    }

    private drawingOf(index: number): Promise<SVGElement> {
        const known = this.drawings.get(index);
        if (known) {
            return known;
        }

        const loading = loadDrawing(this.dishes[index]?.url ?? '');
        this.drawings.set(index, loading);
        loading.catch(() => this.drawings.delete(index));

        return loading;
    }

    private sliceAt(event: MouseEvent): number | undefined {
        return nearestSlice(
            this.left,
            this.elements.button.getBoundingClientRect(),
            event,
        );
    }

    private offset(slice: number, part: number): string {
        return sliceOffset(slice, this.elements.button.offsetWidth * part);
    }
}
