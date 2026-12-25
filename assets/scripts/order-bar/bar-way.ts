import { type Region, roomAbove } from './regions';

const SETTLED_MS = 150;
const FOCUSED = ':focus-visible';

export interface BarRules {
    readonly isAway?: (roomAbove: number) => boolean;
    readonly measure?: () => readonly Region[];
    readonly regions: () => readonly Region[];
    readonly show: (isShown: boolean) => void;
}

export class BarWay {
    private frame = 0;

    private isShown: boolean | null = null;

    private settling = 0;

    private taken: readonly Region[] = [];

    public constructor(
        private readonly bar: HTMLElement,
        private readonly rules: BarRules,
    ) {
        const change = (): void => this.change();
        window.addEventListener('scroll', () => this.follow(), {
            passive: true,
        });
        window.addEventListener('resize', change);
        new ResizeObserver(change).observe(document.body);
        this.measure();
        bar.dataset.minoBarReady = '';
    }

    public change(): void {
        this.follow();
        window.clearTimeout(this.settling);
        this.settling = window.setTimeout(() => this.measure(), SETTLED_MS);
    }

    private follow(): void {
        this.frame ||= window.requestAnimationFrame(() => {
            this.frame = 0;
            this.look();
        });
    }

    private measure(): void {
        this.taken = this.rules.measure?.() ?? [];
        this.look();
    }

    private look(): void {
        const { scrollY } = window;
        const room = roomAbove([
            ...this.rules.regions(),
            ...this.taken.map(({ from, to }) => ({
                from: from - scrollY,
                to: to - scrollY,
            })),
        ]);
        const isAway = this.rules.isAway?.(room) ?? false;
        this.turn(room > 0 && !isAway);
    }

    private turn(isShown: boolean): void {
        const stays = isShown || this.bar.querySelector(FOCUSED) !== null;
        if (stays === this.isShown) {
            return;
        }
        this.isShown = stays;
        this.bar.inert = !stays;
        this.rules.show(stays);
    }
}
