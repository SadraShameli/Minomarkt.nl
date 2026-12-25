enum ViewSelector {
    Image = 'img',
    Link = 'a',
    Photo = '[data-mino-dish-photo]',
    Words = '[data-mino-dish-words]',
}

const ACTIVE_CLASS = 'is-active';
const LEAVING_CLASS = 'is-leaving';
const EASE = 'cubic-bezier(0.3, 0, 0.3, 1)';
const PHOTO = { duration: 400, easing: EASE } as const;
const WORDS_IN = {
    delay: 120,
    duration: 280,
    easing: EASE,
    fill: 'backwards',
} as const;
const WORDS_OUT = { duration: 160, easing: EASE } as const;
const RETURN = { duration: 250, easing: EASE } as const;
const REST = '0px 0px';

interface Look {
    opacity: string;
    translate: string;
}

function lookOf(element: HTMLElement): Look {
    const { opacity, translate } = getComputedStyle(element);

    return { opacity, translate };
}

async function pictured(image: HTMLImageElement): Promise<void> {
    if (!image.complete) {
        await new Promise((resolve) => {
            image.addEventListener('load', resolve, { once: true });
            image.addEventListener('error', resolve, { once: true });
        });
    }
    await image.decode().catch(() => undefined);
}

export class DishView {
    public readonly name: string;

    private readonly image: HTMLImageElement | null;

    private readonly photo: HTMLElement | null;

    private readonly words: readonly HTMLElement[];

    private running: Animation[] = [];

    public constructor(public readonly slide: HTMLElement) {
        this.image = slide.querySelector<HTMLImageElement>(ViewSelector.Image);
        this.photo = slide.querySelector<HTMLElement>(ViewSelector.Photo);
        this.words = Array.from(
            slide.querySelectorAll<HTMLElement>(ViewSelector.Words),
        );
        this.name =
            slide.querySelector(ViewSelector.Link)?.textContent?.trim() ?? '';
    }

    public get isShown(): boolean {
        return this.slide.classList.contains(ACTIVE_CLASS) || this.isLeaving;
    }

    public get isLeaving(): boolean {
        return this.slide.classList.contains(LEAVING_CLASS);
    }

    public load(): void {
        if (this.image?.loading === 'lazy') {
            this.image.loading = 'eager';
        }
    }

    public async ready(patience: number): Promise<void> {
        this.load();
        await Promise.race([
            this.image && pictured(this.image),
            new Promise((resolve) => window.setTimeout(resolve, patience)),
        ]);
    }

    public swap(isActive: boolean): void {
        this.stop();
        this.slide.classList.toggle(ACTIVE_CLASS, isActive);
        this.slide.classList.remove(LEAVING_CLASS);
    }

    public enter(shift: string): void {
        const wasShown = this.isShown;
        const photo = this.photo && lookOf(this.photo);
        const words = this.words.map(lookOf);
        this.swap(true);
        this.fadeLatePhoto();

        const end = { opacity: 1, translate: REST };
        this.play(
            this.photo,
            [
                wasShown && photo
                    ? { ...photo }
                    : { opacity: 0, translate: shift },
                end,
            ],
            PHOTO,
        );
        this.words.forEach((element, index) => {
            const opacity = wasShown ? words[index]?.opacity : '0';
            this.play(
                element,
                [{ opacity: opacity ?? '0' }, { opacity: 1 }],
                WORDS_IN,
            );
        });
    }

    public leave(gone: () => void): void {
        const photo = this.photo && lookOf(this.photo);
        const words = this.words.map(lookOf);
        this.swap(false);
        this.slide.classList.add(LEAVING_CLASS);

        this.play(
            this.photo,
            [{ ...photo }, { ...photo, opacity: 0 }],
            PHOTO,
        )?.addEventListener('finish', () => {
            this.swap(false);
            gone();
        });
        this.words.forEach((element, index) => {
            this.play(
                element,
                [{ opacity: words[index]?.opacity ?? '1' }, { opacity: 0 }],
                WORDS_OUT,
            );
        });
    }

    public hold(distance: number): void {
        this.stop();
        if (this.photo) {
            this.photo.style.translate = `${distance.toFixed(1)}px 0px`;
        }
    }

    public letGo(): void {
        const translate = this.photo?.style.translate;
        if (translate) {
            this.stop();
            this.play(this.photo, [{ translate }, { translate: REST }], RETURN);
        }
    }

    private fadeLatePhoto(): void {
        const { image } = this;
        if (image && !image.complete) {
            image.addEventListener(
                'load',
                () => this.play(image, [{ opacity: 0 }, { opacity: 1 }], PHOTO),
                { once: true },
            );
        }
    }

    private play(
        element: HTMLElement | null,
        keyframes: Keyframe[],
        timing: KeyframeAnimationOptions,
    ): Animation | null {
        const animation = element?.animate(keyframes, timing) ?? null;
        if (animation) {
            this.running.push(animation);
        }

        return animation;
    }

    private stop(): void {
        this.running.forEach((animation) => animation.cancel());
        this.running = [];
        this.photo?.style.removeProperty('translate');
    }
}
