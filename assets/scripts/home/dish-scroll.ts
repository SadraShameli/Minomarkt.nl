import { clamp } from './clamp';

export const DISH_RUNWAY_SELECTOR = '[data-mino-dish-runway]';
const FIRST_SHARE = 0.5;
const SLACK = 0.05;

export class DishScroll {
    private reached = 0;

    private constructor(
        private readonly runway: HTMLElement,
        private readonly panel: HTMLElement,
        private count: number,
        private readonly show: (index: number) => void,
    ) {
        this.reached = this.passed();
        window.addEventListener('scroll', () => this.read(), {
            passive: true,
        });
        window.addEventListener('resize', () => {
            this.reached = this.passed();
        });
    }

    public static along(
        panel: HTMLElement,
        count: number,
        show: (index: number) => void,
    ): DishScroll | null {
        const runway =
            panel.parentElement?.querySelector<HTMLElement>(
                DISH_RUNWAY_SELECTOR,
            );

        return runway ? new DishScroll(runway, panel, count, show) : null;
    }

    public get index(): number {
        return this.reached;
    }

    public choose(index: number): void {
        const distance = this.distance();
        if (distance >= 0 && distance < this.runway.offsetHeight) {
            this.scrollBy(index * this.step() - distance);
        }
        this.reached = this.passed();
    }

    public restart(count: number): void {
        const beyond = this.distance() - this.runway.offsetHeight;
        this.count = count;
        this.runway.style.setProperty('--dish-count', String(count));
        this.scrollBy(
            (beyond < 0 ? 0 : this.runway.offsetHeight + beyond) -
                this.distance(),
        );
        this.reached = this.passed();
    }

    private read(): void {
        const place = this.place();
        if (
            Math.abs(place - this.reached) <= FIRST_SHARE + SLACK ||
            this.passed() === this.reached
        ) {
            return;
        }

        this.reached = this.passed();
        this.show(this.reached);
    }

    private scrollBy(top: number): void {
        if (Math.abs(top) >= 1) {
            window.scrollBy({ behavior: 'instant', top });
        }
    }

    private passed(): number {
        return Math.round(this.place());
    }

    private place(): number {
        const step = this.step();

        return step > 0
            ? clamp(this.distance() / step, 0, this.count - 1)
            : this.reached;
    }

    private step(): number {
        return this.runway.offsetHeight / (this.count - 1 + FIRST_SHARE);
    }

    private distance(): number {
        const layer = this.panel.parentElement ?? this.panel;
        const top = parseFloat(getComputedStyle(this.panel).top) || 0;

        return top - layer.getBoundingClientRect().top;
    }
}
