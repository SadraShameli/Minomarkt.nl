import { steadyScreenHeight } from '~/scripts/utils';

import { HeldSection } from './held-section';

interface Steps {
    count: number;
    isStepping: () => boolean;
    show: (index: number) => void;
}

const SCREENS_PER_STEP = 0.7;
const STEP_DURATION = 700;
const RELEASE_EVENTS = ['scrollend', 'wheel', 'touchmove', 'keydown'] as const;

export class HeldSteps {
    private readonly held: HeldSection | null;

    private isChosen = false;

    private current = 0;

    private target = 0;

    private changedAt = -STEP_DURATION;

    private timer = 0;

    public constructor(
        view: HTMLElement,
        private readonly steps: Steps,
    ) {
        this.held = HeldSection.around(view, () =>
            steps.isStepping()
                ? steadyScreenHeight() * SCREENS_PER_STEP * steps.count
                : 0,
        );
        if (this.held) {
            window.addEventListener('scroll', () => this.follow(), {
                passive: true,
            });
            for (const name of RELEASE_EVENTS) {
                window.addEventListener(
                    name,
                    () => {
                        this.isChosen = false;
                    },
                    { passive: true },
                );
            }
        }
    }

    public choose(index: number): void {
        this.target = index;
        this.show(index);
        if (this.held?.isHolding === true) {
            this.isChosen = true;
            this.held.scrollTo((index + 0.5) / this.steps.count);
        }
    }

    private follow(): void {
        if (this.isChosen || this.held?.isHolding !== true) {
            return;
        }

        const { count } = this.steps;
        this.target = Math.min(
            count - 1,
            Math.floor(this.held.progress() * count),
        );
        this.approach();
    }

    private approach(): void {
        window.clearTimeout(this.timer);
        if (this.target === this.current) {
            return;
        }

        const wait = this.changedAt + STEP_DURATION - performance.now();
        if (wait > 0) {
            this.timer = window.setTimeout(() => this.approach(), wait);

            return;
        }

        this.show(this.current + Math.sign(this.target - this.current));
        this.approach();
    }

    private show(index: number): void {
        this.current = index;
        this.changedAt = performance.now();
        this.steps.show(index);
    }
}
