import {
    onScrollRest,
    onWindowWhilePlaced,
    RestingPlace,
} from '~/scripts/utils';

export interface Span {
    start: number;
    end: number;
    hold?: { start: number; end: number };
    travel?: number;
}

interface ShiftingRow {
    readonly element: HTMLElement;
    readonly reach: number;
    readonly stops: readonly number[];
    position: number;
}

const SHIFTING_CLASS = 'mino-moving-row--shifting';
const FOLLOW_SPEED = 14;
const FIRST_FRAME = 0.016;
const LONGEST_FRAME = 0.05;
const RESTING = 0.3;
const OWN_SCROLL = 2;
const HAND_REST = 160;
const ARRIVED = 1;

export class ScrollingRow implements ShiftingRow {
    public constructor(public readonly element: HTMLElement) {}

    public get reach(): number {
        return this.element.scrollWidth - this.element.clientWidth;
    }

    public get stops(): readonly number[] {
        const { reach } = this;
        const [first, ...others] = Array.from(this.element.children, (card) =>
            card.getBoundingClientRect(),
        );

        return first
            ? [
                  0,
                  ...others
                      .map(({ left }) => left - first.left)
                      .filter((stop) => stop < reach),
                  reach,
              ]
            : [];
    }

    public get position(): number {
        return this.element.scrollLeft;
    }

    public set position(position: number) {
        this.element.scrollLeft = position;
    }
}

export class RowShift {
    private paused = false;

    private position = 0;

    private target = 0;

    private frame = 0;

    private previousFrame = 0;

    private rest = 0;

    private readonly resting = new RestingPlace();

    public constructor(
        private readonly row: ShiftingRow,
        private readonly span: () => Span,
    ) {}

    public start(): void {
        const read = (): void => this.read();
        const { element } = this.row;
        onWindowWhilePlaced(element, ['scroll', 'resize'], read, () =>
            this.pause(),
        );
        onScrollRest(element, () => this.settle());
        element.addEventListener('scroll', () => this.notice(), {
            passive: true,
        });
        element.addEventListener('pointerdown', () => this.release());
        element.addEventListener(
            'wheel',
            ({ deltaX, deltaY }) => {
                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    this.release();
                }
            },
            { passive: true },
        );
        element.addEventListener('focusin', ({ target }) => {
            if (
                this.span().hold === undefined &&
                target instanceof Element &&
                target.matches(':focus-visible')
            ) {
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
        if (this.span().hold !== undefined) {
            return;
        }

        this.pause();
        this.row.element.classList.remove(SHIFTING_CLASS);
    }

    private notice(): void {
        const isOwn =
            !this.paused &&
            Math.abs(this.row.position - this.position) < OWN_SCROLL;
        if (isOwn || this.span().hold === undefined) {
            return;
        }

        this.pause();
        window.clearTimeout(this.rest);
        this.rest = window.setTimeout(() => this.resume(), HAND_REST);
    }

    private resume(): void {
        const { end, hold, start } = this.span();
        this.paused = false;
        this.position = this.row.position;
        this.target = this.position;
        if (
            hold &&
            window.scrollY > hold.start &&
            window.scrollY < hold.end &&
            this.row.reach > 0
        ) {
            window.scrollTo({
                behavior: 'instant',
                top: start + (this.position / this.row.reach) * (end - start),
            });
            this.settle();
        }
    }

    private settle(): void {
        if (this.paused || this.row.reach <= 0) {
            return;
        }

        const { stops } = this.row;
        this.target = this.resting.settle(this.reached(), (value, direction) =>
            direction > 0
                ? (stops.find((stop) => stop > value - ARRIVED) ?? value)
                : (stops.findLast((stop) => stop < value + ARRIVED) ?? value),
        );
        this.approach();
    }

    private reached(): number {
        const { end, start, travel = Infinity } = this.span();

        return (
            Math.min(1, Math.max(0, (window.scrollY - start) / (end - start))) *
            Math.min(travel, this.row.reach)
        );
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
            this.position = this.row.position;
            this.resting.leave();
        }

        this.target = this.resting.passing(this.reached());
        this.row.element.classList.add(SHIFTING_CLASS);
        this.approach();
    }

    private approach(): void {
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
        this.row.position = this.position;
        this.frame = resting
            ? 0
            : window.requestAnimationFrame((next) => this.tick(next));
    }
}
