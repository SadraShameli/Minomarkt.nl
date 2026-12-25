import { Easing, play } from '~/scripts/motion/timing';
import { MOTION_QUERY } from '~/scripts/utils';

enum ServingSelector {
    Serving = '[data-mino-serving]',
    Dish = '[data-mino-serving-dish]',
    Dome = '[data-mino-serving-dome]',
}

const DURATION = 1700;
const STEP = 130;
const VIEW_SHARE = 0.35;
const LIFT_START = 0.24;
const CORNER = 'round var(--plate-corner)';
const COVERED = `inset(100% 0 0 ${CORNER})`;
const UNCOVERED = `inset(0 ${CORNER})`;

class Serving {
    private constructor(
        public readonly element: HTMLElement,
        private readonly dish: HTMLElement,
        private readonly dome: HTMLElement,
    ) {}

    public static of(element: HTMLElement): Serving | null {
        const dish = element.querySelector<HTMLElement>(ServingSelector.Dish);
        const dome = element.querySelector<HTMLElement>(ServingSelector.Dome);

        return dish && dome ? new Serving(element, dish, dome) : null;
    }

    public get isCovered(): boolean {
        return this.dish.style.clipPath !== '';
    }

    public cover(): void {
        this.dome.hidden = false;
        this.dish.style.clipPath = COVERED;
    }

    public async serve(delay: number): Promise<void> {
        const timing = { delay, duration: DURATION, easing: 'linear' };
        this.dish.style.clipPath = '';
        play(
            this.dish,
            [
                { clipPath: COVERED },
                {
                    clipPath: COVERED,
                    easing: Easing.Glide,
                    offset: LIFT_START,
                },
                { clipPath: UNCOVERED },
            ],
            timing,
        );
        await play(
            this.dome,
            [
                { transform: 'none' },
                { offset: 0.08, transform: 'rotate(-2.5deg)' },
                { offset: 0.16, transform: 'rotate(2.5deg)' },
                {
                    easing: Easing.Glide,
                    offset: LIFT_START,
                    opacity: 1,
                    transform: 'none',
                },
                { opacity: 0, transform: 'translateY(-33%)' },
            ],
            timing,
        ).finished;
        this.dome.hidden = !this.isCovered;
    }
}

export function initServing(root: HTMLElement): void {
    if (!window.matchMedia(MOTION_QUERY).matches) {
        return;
    }

    const servings = new Map<Element, Serving>();
    const view = new IntersectionObserver(
        (entries) => {
            let order = 0;
            for (const {
                boundingClientRect,
                intersectionRatio,
                isIntersecting,
                target,
            } of entries) {
                const serving = servings.get(target);
                if (!serving) {
                    continue;
                }
                if (!isIntersecting && boundingClientRect.top > 0) {
                    serving.cover();
                } else if (
                    intersectionRatio >= VIEW_SHARE &&
                    serving.isCovered
                ) {
                    void serving.serve(order * STEP);
                    order += 1;
                }
            }
        },
        { threshold: [0, VIEW_SHARE] },
    );
    for (const element of root.querySelectorAll<HTMLElement>(
        ServingSelector.Serving,
    )) {
        const serving = Serving.of(element);
        if (serving) {
            servings.set(element, serving);
            view.observe(element);
        }
    }
}
