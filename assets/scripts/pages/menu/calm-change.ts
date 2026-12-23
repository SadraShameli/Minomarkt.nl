import { Easing, play, type Timing } from '~/scripts/motion';
import { MOTION_QUERY } from '~/scripts/utils';

enum CalmSelector {
    Body = '[data-mino-menu-body]',
    Fading = '[data-mino-menu-panels], [data-mino-side-list], [data-mino-menu-links]',
    Panels = '[data-mino-menu-panels]',
    Side = '[data-mino-menu-side] > *',
    Footer = '[data-mino-footer]',
}

const LEAVE = 160;
const ENTER = 340;
const GLIDE = 460;
const SHADOW_STEPS = 3;

function nextPaint(): Promise<void> {
    return new Promise((resolve) => {
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => resolve());
        });
    });
}

function elementsAfter(card: HTMLElement): HTMLElement[] {
    const found: HTMLElement[] = [];
    let next = card.nextElementSibling;
    while (next instanceof HTMLElement) {
        found.push(next);
        next = next.nextElementSibling;
    }
    const footer = document.querySelector<HTMLElement>(CalmSelector.Footer);

    return footer ? [...found, footer] : found;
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

        const timing: Timing = { duration: GLIDE, easing: Easing.Glide };
        const view = window.innerHeight;
        const now = lowest(this.body);
        const from = Math.min(before, view);
        const to = Math.min(now, view);
        if (from !== to) {
            const after = elementsAfter(this.card);
            this.glides.push(
                ...after.map((element) =>
                    play(
                        element,
                        [
                            { translate: `0 ${String(from - now)}px` },
                            { translate: `0 ${String(to - now)}px` },
                        ],
                        timing,
                    ),
                ),
                from > to
                    ? this.shrink(this.body, from - now, timing)
                    : this.grow(this.body, now - from, now - to, timing),
            );
        }

        const height = this.side?.offsetHeight ?? 0;
        if (this.side && height > 0 && height !== sideHeight) {
            this.glides.push(
                play(
                    this.side,
                    [
                        { height: `${String(sideHeight)}px` },
                        { height: `${String(height)}px` },
                    ],
                    timing,
                ),
            );
        }
    }

    private shrink(
        body: HTMLElement,
        distance: number,
        timing: Timing,
    ): Animation {
        const { backgroundColor } = getComputedStyle(body);
        const shadows = (length: number): string =>
            Array.from(
                { length: SHADOW_STEPS },
                (_, step) =>
                    `0 ${String((length * (step + 1)) / SHADOW_STEPS)}px 0 0 ${backgroundColor}`,
            ).join(', ');

        return play(
            body,
            [{ boxShadow: shadows(distance) }, { boxShadow: shadows(0) }],
            timing,
        );
    }

    private grow(
        body: HTMLElement,
        from: number,
        to: number,
        timing: Timing,
    ): Animation {
        const corner = getComputedStyle(body).borderBottomLeftRadius;
        const clip = (length: number): string =>
            `inset(0 0 ${String(length)}px 0 round 0 0 ${corner} ${corner})`;

        return play(
            body,
            [{ clipPath: clip(from) }, { clipPath: clip(to) }],
            timing,
        );
    }
}
