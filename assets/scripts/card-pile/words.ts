import { WORDS } from './values';

export class Words {
    private playing: Animation[] = [];

    public constructor(public readonly element: HTMLElement) {}

    public hold(by: number): void {
        this.stop();
        this.element.style.translate = `${by}px`;
    }

    public settle(isAnimated: boolean): void {
        const from = this.halt();
        if (isAnimated) {
            this.play(
                { translate: [`${from.x}px`, '0px'] },
                { ...WORDS.into, delay: 0 },
            );
        }
    }

    public leave(side: number): void {
        const { opacity, x } = this.halt();
        this.play(
            {
                opacity: [opacity, 0],
                translate: [`${x}px`, `${x + side * WORDS.awayBy}px`],
            },
            WORDS.away,
        );
    }

    public arrive(side: number, delay: number = WORDS.into.delay): void {
        this.halt();
        this.play(
            {
                opacity: [0, 1],
                translate: [`${-side * WORDS.from}px`, '0px'],
            },
            { ...WORDS.into, delay, fill: 'backwards' },
        );
    }

    private halt(): { opacity: number; x: number } {
        const { opacity, translate } = getComputedStyle(this.element);
        this.stop();
        this.element.style.translate = '';

        return { opacity: Number(opacity), x: parseFloat(translate) || 0 };
    }

    private play(
        frames: PropertyIndexedKeyframes,
        timing: KeyframeAnimationOptions,
    ): void {
        this.playing.push(this.element.animate(frames, timing));
    }

    private stop(): void {
        for (const animation of this.playing) {
            animation.cancel();
        }
        this.playing = [];
    }
}
