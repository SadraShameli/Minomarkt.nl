import type { DishElements } from './dish-carousel';

import { DishCarousel } from './dish-carousel';

export class DishRow extends DishCarousel {
    public constructor(elements: DishElements) {
        super(elements);
        this.track.addEventListener('scroll', () => this.read(), {
            passive: true,
        });
        this.mark(0);
    }

    protected show(index: number): void {
        const slide = this.slides[index];
        if (slide) {
            this.track.scrollTo({
                behavior: 'instant',
                left: this.center(slide) - this.track.clientWidth / 2,
            });
        }
    }

    protected replace(slides: readonly HTMLElement[]): void {
        this.fill(slides);
    }

    protected restart(): void {
        this.track.scrollTo({ behavior: 'instant', left: 0 });
    }

    private center(slide: HTMLElement): number {
        return slide.offsetLeft - this.track.offsetLeft + slide.offsetWidth / 2;
    }

    private read(): void {
        const middle = this.track.scrollLeft + this.track.clientWidth / 2;
        const distances = this.slides.map((slide) =>
            Math.abs(this.center(slide) - middle),
        );
        const nearest = distances.indexOf(Math.min(...distances));
        if (nearest !== this.current) {
            this.mark(nearest);
        }
    }
}
