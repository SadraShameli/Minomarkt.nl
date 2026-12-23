import { elementsAfter, GLIDE_TIMING, glideEdge, play } from '~/scripts/motion';
import { MOTION_QUERY } from '~/scripts/utils';

enum CalmSelector {
    Body = '[data-mino-menu-body]',
    Fading = '[data-mino-menu-panels], [data-mino-side-list], [data-mino-menu-links]',
    Panels = '[data-mino-menu-panels]',
    Side = '[data-mino-menu-side] > *',
}

const LEAVE = 160;
const ENTER = 340;

function nextPaint(): Promise<void> {
    return new Promise((resolve) => {
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => resolve());
        });
    });
}

function lowest(element: HTMLElement): number {
    return element.getBoundingClientRect().bottom;
}

export class CalmChange {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly body: HTMLElement | null;

    private readonly panels: HTMLElement | null;

    private readonly side: HTMLElement | null;

    private readonly fading: readonly HTMLElement[];

    private waiting: Promise<void> | null = null;

    private turn = 0;

    private shades: Animation[] = [];

    private glides: Animation[] = [];

    public constructor(
        private readonly card: HTMLElement,
        private readonly change: () => void,
    ) {
        this.body = card.querySelector<HTMLElement>(CalmSelector.Body);
        this.panels = card.querySelector<HTMLElement>(CalmSelector.Panels);
        this.side = card.querySelector<HTMLElement>(CalmSelector.Side);
        this.fading = [
            ...card.querySelectorAll<HTMLElement>(CalmSelector.Fading),
        ];
    }

    public now(): void {
        this.turn++;
        this.waiting = null;
        this.reset();
        this.changeInPlace();
    }

    public run(): Promise<void> {
        if (!this.motion.matches) {
            this.now();

            return Promise.resolve();
        }

        this.waiting ??= this.play(++this.turn);

        return this.waiting;
    }

    private async play(turn: number): Promise<void> {
        const leaving = this.fading.map((element) =>
            element.animate([{ opacity: 0 }], {
                duration: LEAVE,
                easing: 'ease-in',
                fill: 'forwards',
            }),
        );
        this.shades.push(...leaving);
        await Promise.allSettled(leaving.map(({ finished }) => finished));
        if (turn !== this.turn) {
            return;
        }

        const bottom = this.body ? lowest(this.body) : 0;
        const sideHeight = this.side?.offsetHeight ?? 0;
        this.fading.forEach((element) => {
            element.style.visibility = 'hidden';
        });
        this.waiting = null;
        this.changeInPlace();
        this.glide(bottom, sideHeight);
        await nextPaint();
        if (turn === this.turn) {
            this.enter();
        }
    }

    private enter(): void {
        this.reset();
        this.shades = this.fading.map((element) =>
            play(element, [{ opacity: 0 }], {
                duration: ENTER,
                easing: 'ease-out',
            }),
        );
    }

    private reset(): void {
        this.shades.forEach((shade) => shade.cancel());
        this.shades = [];
        this.fading.forEach((element) => {
            element.style.visibility = '';
        });
    }

    private changeInPlace(): void {
        const top = window.scrollY;
        if (this.panels) {
            this.panels.style.minHeight = '';
        }
        this.change();
        const missing =
            top + window.innerHeight - document.documentElement.scrollHeight;
        if (missing > 0 && this.panels) {
            this.panels.style.minHeight = `${String(this.panels.offsetHeight + missing)}px`;
        }
        if (window.scrollY !== top) {
            window.scrollTo({ behavior: 'instant', top });
        }
    }

    private glide(before: number, sideHeight: number): void {
        this.glides.forEach((glide) => glide.cancel());
        this.glides = [];
        if (!this.body) {
            return;
        }

        this.glides.push(
            ...glideEdge(this.body, {
                after: elementsAfter(this.card),
                before,
            }),
        );

        const height = this.side?.offsetHeight ?? 0;
        if (this.side && height > 0 && height !== sideHeight) {
            this.glides.push(
                play(
                    this.side,
                    [
                        { height: `${String(sideHeight)}px` },
                        { height: `${String(height)}px` },
                    ],
                    GLIDE_TIMING,
                ),
            );
        }
    }
}
