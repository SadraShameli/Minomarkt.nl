import type { DishElements } from './dish-carousel';

import { clamp } from './clamp';
import { DishSwitch } from './dish-switch';
import { DishTurner } from './dish-turner';

const COUNT_TIME = 500;
const COUNT_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

export class DishSlider extends DishTurner {
    protected readonly canTurn = true;

    private readonly transition: DishSwitch;

    private readonly number: HTMLElement;

    private centers: number[] = [];

    public constructor(elements: DishElements) {
        super(elements);
        this.number = elements.number;
        this.transition = new DishSwitch(elements.track);
        this.measure();
        this.mark(0);
        this.follower.jump(0);
        this.turnByHand(this.track);
        window.addEventListener('resize', () => this.remeasure());
        void document.fonts.ready.then(() => this.remeasure());
    }

    protected get dishWidth(): number {
        return (
            (this.centers[1] ?? 0) - (this.centers[0] ?? 0) ||
            this.track.offsetWidth
        );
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

    protected override restart(): void {
        this.measure();
        super.restart();
    }

    protected replace(slides: readonly HTMLElement[], direction: 1 | -1): void {
        this.transition.leave(this.slides, direction);
        this.fill(slides);
        this.transition.enter(slides[0], direction);
    }

    protected draw(): void {
        const { position: place } = this.follower;
        const nearest = clamp(Math.round(place), 0, this.lastIndex());
        if (nearest !== this.current) {
            this.mark(nearest);
        }

        const index = clamp(Math.floor(place), 0, this.lastIndex());
        const from = this.centers[index] ?? 0;
        const center = from + this.dishWidth * (place - index);
        const shift = window.innerWidth / 2 - center;
        this.track.style.transform = `translate3d(${shift}px, 0, 0)`;
        this.slides.forEach((slide, position) => {
            const offset = clamp(position - place, -1, 1);
            slide.style.setProperty('--dish-offset', offset.toFixed(4));
            slide.style.setProperty(
                '--dish-distance',
                Math.abs(offset).toFixed(4),
            );
        });
    }

    private measure(): void {
        this.centers = this.slides.map(
            (slide) =>
                slide.offsetLeft -
                this.track.offsetLeft +
                slide.offsetWidth / 2,
        );
    }

    private remeasure(): void {
        this.measure();
        this.draw();
    }
}
