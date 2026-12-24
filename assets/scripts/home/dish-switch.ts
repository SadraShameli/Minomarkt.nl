enum SwitchSelector {
    Frame = '.mino-dish__frame',
    Image = 'img',
}

const LEAVING_CLASS = 'mino-dishes__track--leaving';
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_IN = 'cubic-bezier(0.5, 0, 0.9, 0.5)';
const LEAVE_TIME = 170;
const ENTER_TIME = 650;
const IMAGE_TIME = 800;
const ENTER_DELAY = 150;

export class DishSwitch {
    private leaving: HTMLElement | null = null;

    private running: Animation[] = [];

    public constructor(private readonly track: HTMLElement) {}

    public leave(slides: readonly HTMLElement[], direction: 1 | -1): void {
        this.stop();

        const { track } = this;
        const leaving = document.createElement('div');
        leaving.className = `${track.className} ${LEAVING_CLASS}`;
        leaving.inert = true;
        leaving.style.top = `${track.offsetTop}px`;
        leaving.style.height = `${track.offsetHeight}px`;
        leaving.style.transform = track.style.transform;
        leaving.append(...slides);
        track.before(leaving);
        this.leaving = leaving;

        leaving
            .animate(
                [
                    { opacity: 1, translate: '0px' },
                    { opacity: 0, translate: `${-14 * direction}vw` },
                ],
                { duration: LEAVE_TIME, easing: EASE_IN, fill: 'forwards' },
            )
            .addEventListener('finish', () => leaving.remove());
    }

    public enter(slide: HTMLElement | undefined, direction: 1 | -1): void {
        this.running.push(
            this.track.animate(
                [
                    { opacity: 0, translate: `${12 * direction}vw` },
                    { opacity: 1, translate: '0px' },
                ],
                {
                    delay: ENTER_DELAY,
                    duration: ENTER_TIME,
                    easing: EASE_OUT,
                    fill: 'backwards',
                },
            ),
        );

        const frame = slide?.querySelector<HTMLElement>(SwitchSelector.Frame);
        const image = frame?.querySelector<HTMLImageElement>(
            SwitchSelector.Image,
        );
        if (frame && image) {
            this.enterPhoto(frame, image, direction);
        }
    }

    private enterPhoto(
        frame: HTMLElement,
        image: HTMLImageElement,
        direction: 1 | -1,
    ): void {
        const animation = frame.animate(
            [
                {
                    opacity: 0,
                    scale: '0.86',
                    translate: `${26 * direction}vw`,
                },
                { opacity: 1, scale: '1', translate: '0px' },
            ],
            {
                delay: ENTER_DELAY,
                duration: IMAGE_TIME,
                easing: EASE_OUT,
                fill: 'backwards',
            },
        );
        this.running.push(animation);

        if (!image.complete) {
            animation.pause();
            const play = (): void => {
                if (animation.playState === 'paused') {
                    animation.play();
                }
            };
            image.addEventListener('load', play, { once: true });
            image.addEventListener('error', play, { once: true });
        }
    }

    private stop(): void {
        this.leaving?.remove();
        this.leaving = null;
        this.running.forEach((animation) => animation.cancel());
        this.running = [];
    }
}
