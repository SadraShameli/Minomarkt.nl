import { onWindowWhilePlaced } from './while-placed';

export type Direction = 1 | -1;

type StopAfter = (value: number, direction: Direction) => number;

const TELLS_REST = 'onscrollend' in window;
const QUIET = 160;
const TOUCH_ENDS = ['touchend', 'touchcancel'] as const;

export function onScrollRest(placed: HTMLElement, rested: () => void): void {
    if (TELLS_REST) {
        onWindowWhilePlaced(placed, ['scrollend'], rested);

        return;
    }

    let timer = 0;
    let isTouched = false;
    const wait = (): void => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
            if (!isTouched) {
                rested();
            }
        }, QUIET);
    };
    onWindowWhilePlaced(placed, ['scroll'], wait);
    onWindowWhilePlaced(placed, ['touchstart'], () => {
        isTouched = true;
    });
    onWindowWhilePlaced(placed, TOUCH_ENDS, () => {
        isTouched = false;
        wait();
    });
}

export class RestingPlace {
    private direction: Direction = 1;

    private scrolled = window.scrollY;

    private place: number | null = null;

    public passing(value: number): number {
        const { scrollY } = window;
        if (scrollY !== this.scrolled) {
            this.direction = scrollY > this.scrolled ? 1 : -1;
            this.scrolled = scrollY;
        }
        if (this.place !== null && (value - this.place) * this.direction > 0) {
            this.place = null;
        }

        return this.place ?? value;
    }

    public settle(value: number, stopAfter: StopAfter): number {
        this.place = stopAfter(this.passing(value), this.direction);

        return this.place;
    }

    public leave(): void {
        this.place = null;
    }
}
