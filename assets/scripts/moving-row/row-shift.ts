export interface Span {
    start: number;
    end: number;
}

const SHIFTING_CLASS = 'mino-moving-row--shifting';
const LARGEST_PACE = 1.2;
const FOLLOW_SPEED = 14;
const FIRST_FRAME = 0.016;
const LONGEST_FRAME = 0.05;
const RESTING = 0.3;

export class RowShift {
    private paused = false;

    private position = 0;

    private target = 0;

    private frame = 0;

    private previousFrame = 0;

    public constructor(
        private readonly row: HTMLElement,
        private readonly span: () => Span,
    ) {}

    public start(): void {
        const read = (): void => this.read();
        window.addEventListener('scroll', read, { passive: true });
        window.addEventListener('resize', read);
        this.row.addEventListener('pointerdown', () => this.release());
        this.row.addEventListener(
            'wheel',
            ({ deltaX, deltaY }) => {
                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    this.release();
                }
            },
            { passive: true },
        );
        this.row.addEventListener('focusin', ({ target }) => {
            if (target instanceof Element && target.matches(':focus-visible')) {
                this.pause();
            }
        });
        read();
    }

    public pause(): void {
        this.paused = true;
        window.cancelAnimationFrame(this.frame);
        this.frame = 0;
    }

    private release(): void {
        this.pause();
        this.row.classList.remove(SHIFTING_CLASS);
    }

    private read(): void {
        const { end, start } = this.span();
        const outside =
            window.scrollY < start - window.innerHeight ||
            window.scrollY > end + window.innerHeight;
        if (this.paused && !outside) {
            return;
        }

        if (this.paused) {
            this.paused = false;
            this.position = this.row.scrollLeft;
        }

        const distance = end - start;
        const reach = Math.min(
            this.row.scrollWidth - this.row.clientWidth,
            distance * LARGEST_PACE,
        );
        const progress = Math.min(
            1,
            Math.max(0, (window.scrollY - start) / distance),
        );
        this.target = progress * reach;
        this.row.classList.add(SHIFTING_CLASS);
        if (this.target !== this.position && this.frame === 0) {
            this.previousFrame = 0;
            this.frame = window.requestAnimationFrame((now) => this.tick(now));
        }
    }

    private tick(now: number): void {
        const elapsed =
            this.previousFrame === 0
                ? FIRST_FRAME
                : Math.min(LONGEST_FRAME, (now - this.previousFrame) / 1000);
        this.previousFrame = now;
        this.position +=
            (this.target - this.position) *
            (1 - Math.exp(-elapsed * FOLLOW_SPEED));
        const resting = Math.abs(this.target - this.position) < RESTING;
        if (resting) {
            this.position = this.target;
        }
        this.row.scrollLeft = this.position;
        this.frame = resting
            ? 0
            : window.requestAnimationFrame((next) => this.tick(next));
    }
}
