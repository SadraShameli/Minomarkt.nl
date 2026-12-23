import { MOTION_QUERY } from '~/scripts/utils';

const PROPERTY = '--pile-floor';
const REST_PROPERTY = '--pile-rest';
const MOVES = [
    'scroll',
    'resize',
    'transitionrun',
    'transitionend',
    'animationend',
    'click',
];
const SLIDE = { duration: 400, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

export function onLayoutMove(run: () => void, signal?: AbortSignal): void {
    for (const type of MOVES) {
        window.addEventListener(type, run, {
            capture: true,
            passive: true,
            ...(signal ? { signal } : {}),
        });
    }
}

export class Floor {
    private height = 0;

    private slide: Animation | null = null;

    public constructor(
        private readonly element: HTMLElement,
        private readonly moved: () => void,
    ) {}

    public get current(): number {
        return Math.max(this.height, this.rest);
    }

    public get rest(): number {
        return (
            parseFloat(
                getComputedStyle(this.element).getPropertyValue(REST_PROPERTY),
            ) || 0
        );
    }

    public stand(height: number, mayGlide: boolean): void {
        const goal = Math.round(height);
        if (goal === this.height) {
            return;
        }
        const old = this.element.getBoundingClientRect().bottom;
        this.height = goal;
        this.slide?.cancel();
        this.element.style.setProperty(PROPERTY, `${goal}px`);
        this.moved();
        const distance = old - this.element.getBoundingClientRect().bottom;
        if (
            mayGlide &&
            distance !== 0 &&
            window.matchMedia(MOTION_QUERY).matches
        ) {
            this.slide = this.element.animate(
                { translate: [`0 ${distance}px`, '0 0'] },
                SLIDE,
            );
            this.slide.onfinish = this.moved;
        }
    }
}
