import { MOTION_QUERY } from './media';

const TIMING: KeyframeAnimationOptions = {
    duration: 250,
    easing: 'ease-in-out',
};
const LEAST = 1;
const GLIDING_ATTRIBUTE = 'data-mino-gliding';

function heightOf(box: Element): number {
    return box.getBoundingClientRect().height;
}

export class HeightGlide {
    private shown = 0;

    private target = 0;

    private animation: Animation | null = null;

    private constructor(private readonly box: HTMLElement) {
        new ResizeObserver(() => {
            this.shown = heightOf(box);
        }).observe(box);
        new MutationObserver(() => this.follow()).observe(box, {
            attributeFilter: ['hidden'],
            childList: true,
            subtree: true,
        });
    }

    public static on(box: HTMLElement): void {
        new HeightGlide(box);
    }

    private follow(): void {
        const { animation, box, shown, target } = this;
        const elapsed = animation?.currentTime ?? null;
        animation?.cancel();
        const height = heightOf(box);
        this.target = height;
        if (animation && Math.abs(height - target) < LEAST) {
            animation.play();
            animation.currentTime = elapsed;
        } else {
            this.glide(shown, height);
        }
    }

    private glide(from: number, to: number): void {
        const { box } = this;
        this.animation = null;
        box.removeAttribute(GLIDING_ATTRIBUTE);
        if (
            from === 0 ||
            to === 0 ||
            Math.abs(to - from) < LEAST ||
            !window.matchMedia(MOTION_QUERY).matches
        ) {
            return;
        }

        box.setAttribute(GLIDING_ATTRIBUTE, '');
        const animation = box.animate(
            [{ height: `${String(from)}px` }, { height: `${String(to)}px` }],
            TIMING,
        );
        this.animation = animation;
        animation.addEventListener('finish', () => {
            if (this.animation === animation) {
                this.animation = null;
                box.removeAttribute(GLIDING_ATTRIBUTE);
            }
        });
    }
}
