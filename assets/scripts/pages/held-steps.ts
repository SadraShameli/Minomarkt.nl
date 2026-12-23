import { HeldSection } from './held-section';

interface Steps {
    count: number;
    isStepping: () => boolean;
    show: (index: number) => void;
}

const SCREENS_PER_STEP = 0.45;
const RELEASE_EVENTS = ['scrollend', 'wheel', 'touchmove', 'keydown'] as const;

export class HeldSteps {
    private readonly held: HeldSection | null;

    private isChosen = false;

    public constructor(
        view: HTMLElement,
        private readonly steps: Steps,
    ) {
        this.held = HeldSection.around(view, () =>
            steps.isStepping()
                ? window.innerHeight * SCREENS_PER_STEP * steps.count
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
        this.steps.show(index);
        if (this.held?.isHolding === true) {
            this.isChosen = true;
            this.held.scrollTo((index + 0.5) / this.steps.count);
        }
    }

    private follow(): void {
        if (this.isChosen || this.held?.isHolding !== true) {
            return;
        }

        const { count, show } = this.steps;
        show(Math.min(count - 1, Math.floor(this.held.progress() * count)));
    }
}
