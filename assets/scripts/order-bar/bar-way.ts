import { onLayoutMove } from '~/scripts/card-pile';

import { coversControl } from './covered';
import { isInside, type Region } from './regions';

const REST_MS = 150;
const FOCUSED = ':focus-visible';

export interface BarRules {
    readonly isAway?: () => boolean;
    readonly refresh?: () => void;
    readonly regions: () => readonly Region[];
    readonly show: (isShown: boolean) => void;
}

export class BarWay {
    private frame = 0;

    private isShown: boolean | null = null;

    private rest = 0;

    public constructor(
        private readonly bar: HTMLElement,
        private readonly rules: BarRules,
    ) {
        const follow = (): void => this.follow();
        window.addEventListener('scroll', follow, { passive: true });
        window.addEventListener('resize', follow);
        new ResizeObserver(follow).observe(document.body);
        onLayoutMove(() => this.lookLater());
        this.look();
        bar.dataset.minoBarReady = '';
    }

    public follow(): void {
        this.frame ||= window.requestAnimationFrame(() => {
            this.frame = 0;
            if (this.mustLeave()) {
                this.turn(false);
            }
            this.lookLater();
        });
    }

    private lookLater(): void {
        window.clearTimeout(this.rest);
        this.rest = window.setTimeout(() => this.look(), REST_MS);
    }

    private look(): void {
        this.rules.refresh?.();
        this.turn(!this.mustLeave() && !coversControl(this.bar));
    }

    private mustLeave(): boolean {
        const isAway = this.rules.isAway?.() ?? false;

        return isAway || isInside(this.rules.regions());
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
