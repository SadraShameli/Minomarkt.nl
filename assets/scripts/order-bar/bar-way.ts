import type { BarPlace } from '~/scripts/utils';

import { type Region, roomAbove } from './regions';

const SETTLED_MS = 150;
const FOCUSED = ':focus-visible';

export interface BarRules {
    readonly isAway?: (place: BarPlace) => boolean;
    readonly measure?: () => readonly Region[];
    readonly regions: () => readonly Region[];
    readonly shortestStay?: number;
    readonly show: (isShown: boolean) => void;
}

export class BarWay {
    private frame = 0;

    private isShown: boolean | null = null;

    private settling = 0;

    private operated: readonly Region[] = [];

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
        this.operated = this.rules.measure?.() ?? [];
        this.look();
    }

    private look(): void {
        const { scrollY } = window;
        const { isAway, regions, shortestStay } = this.rules;
        const room = roomAbove(regions(), shortestStay);
        const isFree = !this.operated.some(
            ({ from, to }) => from < scrollY && to > scrollY,
        );
        const retreats = isAway?.({ isFree, roomAbove: room }) ?? false;
        this.turn(room > 0 && !retreats);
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
